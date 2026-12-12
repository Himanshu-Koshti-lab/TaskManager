# Run TaskManager in the local kind cluster (see deploy/ and the README's "Kubernetes (kind)" section).
# ENV picks the environment (default dev): namespace product-$(ENV), its database from PGaas in infra-$(ENV);
# manifests deploy/overlays/$(ENV)/.
#   make pgaas-token    store the app token a PGaas admin issued (once; asks for it, does not echo it)
#   make deploy         build image → load into kind → apply → wait (the database comes from PGaas)
#   make port-forward   open http://localhost:8104
#   make undeploy       delete TaskManager (the shared namespace and the database in PGaas stay)
#
# On your machine, with the same PGaas database (see scripts/pgaas-db.sh):
#   ./run.sh  /  ./run-dev.sh   or   make compose-up / compose-down

KIND_CLUSTER ?= learn
ENV          ?= dev
NS           := product-$(ENV)
OVERLAY      := deploy/overlays/$(ENV)
# Stop early on an environment without an overlay (make deploy ENV=stage).
ifeq ($(wildcard $(OVERLAY)/kustomization.yaml),)
$(error No overlay for ENV=$(ENV): see deploy/overlays/)
endif
VERSION      := 1.4.0
IMAGE        := taskmanager:$(VERSION)
# Local port (dev is the only environment).
LOCAL_PORT   ?= 8104
SHELL        := /bin/bash

.PHONY: image kind-load pgaas-token check-token deploy status port-forward compose-up compose-down undeploy

image:
	docker build -t $(IMAGE) .

kind-load: image
	kind load docker-image $(IMAGE) --name $(KIND_CLUSTER)

## The token from PGaas → Registry → taskmanager/dev → issue token. pgaas-agent uses it to ask for the database.
pgaas-token:
	@kubectl apply -f $(OVERLAY)/namespace.yaml >/dev/null
	@printf "PGaas app token for taskmanager/$(ENV): "; stty -echo 2>/dev/null; read token; stty echo 2>/dev/null; echo; \
	  test -n "$$token" || { echo "no token given"; exit 1; }; \
	  kubectl -n $(NS) create secret generic taskmanager-pgaas-token --from-literal=PGAAS_TOKEN="$$token" \
	    --dry-run=client -o yaml | kubectl apply -f - >/dev/null && echo "secret/taskmanager-pgaas-token saved"
	@kubectl -n $(NS) rollout restart deploy/taskmanager >/dev/null 2>&1 || true

check-token:
	@kubectl -n $(NS) get secret taskmanager-pgaas-token >/dev/null 2>&1 || \
	  { echo "No PGaas app token yet: ask a PGaas admin to issue one for taskmanager/$(ENV), then run: make pgaas-token"; exit 1; }

deploy: kind-load check-token
	@# Same image tag after a rebuild: if it was already running, restart it so the pod picks up the new image.
	@existed=$$(kubectl -n $(NS) get deploy/taskmanager -o name 2>/dev/null); \
	  kubectl apply -k $(OVERLAY) && \
	  if [ -n "$$existed" ]; then kubectl -n $(NS) rollout restart deploy/taskmanager; fi
	@# pgaas-agent used to be a Deployment of its own; it is a sidecar in TaskManager's pod now, so the old one goes.
	@kubectl -n $(NS) delete deploy/taskmanager-pgaas-agent --ignore-not-found >/dev/null
	@# Pods wait for the Secret taskmanager-db, which its pgaas-agent sidecar writes once PGaas sends the credentials.
	kubectl -n $(NS) rollout status deploy/taskmanager --timeout=300s || \
	  { echo "Still waiting for the database: kubectl -n $(NS) logs deploy/taskmanager -c pgaas-agent"; exit 1; }
	@echo "Now: make port-forward ENV=$(ENV)  ->  http://localhost:$(LOCAL_PORT)"

status:
	kubectl -n $(NS) get pods,svc -o wide
	@db=$$(kubectl -n $(NS) get secret taskmanager-db -o jsonpath='{.data.PGDATABASE}' 2>/dev/null | base64 -d); \
	  echo "database: $${db:-not delivered yet (kubectl -n $(NS) logs deploy/taskmanager -c pgaas-agent)}"

port-forward:
	kubectl -n $(NS) port-forward svc/taskmanager $(LOCAL_PORT):8080

## Docker on this machine, with TaskManager's PGaas database. The port-forward keeps running until compose-down.
compose-up:
	@source scripts/pgaas-db.sh && docker compose up -d --build && echo "TaskManager: http://localhost:8080"

compose-down:
	docker compose down
	@# Only loads the script's functions (TASKMANAGER_DB=h2 skips the lookup), then stops the port-forward it started.
	@TASKMANAGER_DB=h2 source scripts/pgaas-db.sh >/dev/null && pgaas_db_stop

## The namespace is shared with the other product apps, so only TaskManager's own objects go.
undeploy:
	kubectl -n $(NS) delete -k deploy/base --ignore-not-found
	kubectl -n $(NS) delete secret/taskmanager-pgaas-token secret/taskmanager-db --ignore-not-found
