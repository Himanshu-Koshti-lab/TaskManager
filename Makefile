# Run TaskManager in the local kind cluster (see deploy/ and the README's "Kubernetes (kind)" section).
#   make deploy         build image → load into kind → create secret → apply → wait
#   make port-forward   open http://localhost:8104
#   make undeploy       delete everything, data included

KIND_CLUSTER ?= learn
NS           := taskmanager
VERSION      := 1.1.0
IMAGE        := taskmanager:$(VERSION)
LOCAL_PORT   ?= 8104

.PHONY: image kind-load secrets deploy status port-forward undeploy

image:
	docker build -t $(IMAGE) .

kind-load: image
	kind load docker-image $(IMAGE) --name $(KIND_CLUSTER)

## Random database password, created once: H2 fixes it when the database file is first created.
secrets:
	@kubectl apply -f deploy/00-namespace.yaml >/dev/null
	@if kubectl -n $(NS) get secret taskmanager-secrets >/dev/null 2>&1; then echo "secret/taskmanager-secrets exists, keeping it"; else \
	  kubectl -n $(NS) create secret generic taskmanager-secrets \
	    --from-literal=SPRING_DATASOURCE_PASSWORD=$$(openssl rand -hex 24); fi

deploy: kind-load secrets
	@# Same image tag after a rebuild: if it was already running, restart it so the pod picks up the new image.
	@existed=$$(kubectl -n $(NS) get deploy/taskmanager -o name 2>/dev/null); \
	  kubectl apply -f deploy/ && \
	  if [ -n "$$existed" ]; then kubectl -n $(NS) rollout restart deploy/taskmanager; fi
	kubectl -n $(NS) rollout status deploy/taskmanager --timeout=300s
	@echo "Now: make port-forward  ->  http://localhost:$(LOCAL_PORT)"

status:
	kubectl -n $(NS) get pods,svc,pvc -o wide

port-forward:
	kubectl -n $(NS) port-forward svc/taskmanager $(LOCAL_PORT):8080

undeploy:
	kubectl delete namespace $(NS) --ignore-not-found
