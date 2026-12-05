# Run TaskManager in the local kind cluster (see deploy/ and the README's "Kubernetes (kind)" section).
#   make pgaas-token    store the app token a PGaas admin issued (once; asks for it, does not echo it)
#   make deploy         build image → load into kind → apply → wait (the database comes from PGaas)
#   make port-forward   open http://localhost:8104
#   make undeploy       delete everything, data included

KIND_CLUSTER ?= learn
NS           := taskmanager
VERSION      := 1.2.0
IMAGE        := taskmanager:$(VERSION)
LOCAL_PORT   ?= 8104

.PHONY: image kind-load pgaas-token check-token deploy status port-forward undeploy

image:
	docker build -t $(IMAGE) .

kind-load: image
	kind load docker-image $(IMAGE) --name $(KIND_CLUSTER)

## The token from PGaas → Registry → taskmanager/dev → issue token. pgaas-agent uses it to ask for the database.
pgaas-token:
	@kubectl apply -f deploy/00-namespace.yaml >/dev/null
	@printf "PGaas app token for taskmanager/dev: "; stty -echo 2>/dev/null; read token; stty echo 2>/dev/null; echo; \
	  test -n "$$token" || { echo "no token given"; exit 1; }; \
	  kubectl -n $(NS) create secret generic taskmanager-pgaas-token --from-literal=PGAAS_TOKEN="$$token" \
	    --dry-run=client -o yaml | kubectl apply -f - >/dev/null && echo "secret/taskmanager-pgaas-token saved"
	@kubectl -n $(NS) rollout restart deploy/taskmanager-pgaas-agent >/dev/null 2>&1 || true

check-token:
	@kubectl -n $(NS) get secret taskmanager-pgaas-token >/dev/null 2>&1 || \
	  { echo "No PGaas app token yet: ask a PGaas admin to issue one for taskmanager/dev, then run: make pgaas-token"; exit 1; }

deploy: kind-load check-token
	@# Same image tag after a rebuild: if it was already running, restart it so the pod picks up the new image.
	@existed=$$(kubectl -n $(NS) get deploy/taskmanager -o name 2>/dev/null); \
	  kubectl apply -f deploy/ && \
	  if [ -n "$$existed" ]; then kubectl -n $(NS) rollout restart deploy/taskmanager; fi
	kubectl -n $(NS) rollout status deploy/taskmanager-pgaas-agent --timeout=120s
	@# Pods wait for the Secret taskmanager-db, which pgaas-agent writes once PGaas sends the credentials.
	kubectl -n $(NS) rollout status deploy/taskmanager --timeout=300s || \
	  { echo "Still waiting for the database: kubectl -n $(NS) logs deploy/taskmanager-pgaas-agent"; exit 1; }
	@echo "Now: make port-forward  ->  http://localhost:$(LOCAL_PORT)"

status:
	kubectl -n $(NS) get pods,svc -o wide
	@db=$$(kubectl -n $(NS) get secret taskmanager-db -o jsonpath='{.data.PGDATABASE}' 2>/dev/null | base64 -d); \
	  echo "database: $${db:-not delivered yet (kubectl -n $(NS) logs deploy/taskmanager-pgaas-agent)}"

port-forward:
	kubectl -n $(NS) port-forward svc/taskmanager $(LOCAL_PORT):8080

undeploy:
	kubectl delete namespace $(NS) --ignore-not-found
