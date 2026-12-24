# Task Manager on Kubernetes: Personal Lab

A hands-on Kubernetes lab. A small **Task Manager** application (frontend, FastAPI backend and PostgreSQL database) is deployed on a local cluster with **minikube**, using only declarative YAML manifests.

The goal of this repository is to learn how the pieces of Kubernetes fit together: configuration, storage, a stateful database, replicated services, health checks, external access and autoscaling. The history is organized in phases, one commit per phase, so each step can be read and tested on its own.

## Architecture

```
Browser
   │  http://taskmanager.local
   ▼
Ingress (NGINX)
   ├── /api ──► Service "backend"  :8000 ──► Deployment "backend"  (3 Pods)
   │                                              │
   │                                              │  POSTGRES_HOST=postgres
   │                                              ▼
   │                                     Service "postgres" :5432
   │                                              │
   │                                              ▼
   │                                     StatefulSet "postgres" (postgres-0)
   │                                              │
   │                                              ▼
   │                                     PVC "postgres-pvc" ─► PV "postgres-pv"
   │
   └── /    ──► Service "frontend" :80   ──► Deployment "frontend" (1 Pod)

ConfigMap "taskmanager-config" + Secret "taskmanager-secrets"
   └── injected as environment variables into the backend and the database
```

## What is deployed

| Component | Kubernetes objects | Notes |
|---|---|---|
| Namespace | `Namespace` | Everything lives in `k8s-lab` |
| Configuration | `ConfigMap`, `Secret` | Database name, host and port; user and password |
| Storage | `StorageClass`, `PersistentVolume`, `PersistentVolumeClaim` | Static provisioning with a `hostPath` volume of 1Gi |
| Database | `StatefulSet`, `Service` (ClusterIP), headless `Service` | PostgreSQL 17, data kept on the PVC |
| Backend | `Deployment`, `Service` (ClusterIP) | FastAPI on port 8000, 3 replicas, health probes, resource requests and limits |
| Frontend | `Deployment`, `Service` (ClusterIP) | Static site served on port 80 |
| External access | `Ingress`, `Service` (NodePort) | Ingress routes `/api` and `/`; NodePort exposes the frontend directly |
| Autoscaling | `HorizontalPodAutoscaler` | Backend scales from 3 to 6 replicas based on CPU |

## Repository structure

```
.
├── compose.yml                  # Run the whole app locally with Docker Compose
├── frontend/                    # Frontend source code and Dockerfile
├── backend/                     # Backend source code and Dockerfile
└── kubernetes/
    ├── namespace/
    │   └── namespace.yaml
    ├── config/
    │   ├── configmap.yaml
    │   └── secrets.example.yaml     # Copy to secrets.yaml (ignored by Git)
    ├── storage/
    │   ├── storageclass.yaml
    │   ├── pv.yaml
    │   └── postgres-pvc.yaml
    ├── database/
    │   ├── service.yaml
    │   └── statefulset.yaml
    ├── backend/
    │   ├── deployment.yaml
    │   ├── service.yaml
    │   └── hpa.yaml
    ├── frontend/
    │   ├── deployment.yaml
    │   └── service.yaml
    └── networking/
        ├── ingress.yaml
        └── nodeport.yaml
```

## Prerequisites

- [Docker](https://docs.docker.com/get-docker/)
- [minikube](https://minikube.sigs.k8s.io/docs/start/)
- [kubectl](https://kubernetes.io/docs/tasks/tools/)

## Run it locally with Docker Compose

This is the first version of the project, before Kubernetes:

```bash
docker compose -f compose.yml up --build
```

## Deploy on Kubernetes

### 1. Start the cluster and enable the add-ons

```bash
minikube start
minikube addons enable ingress
minikube addons enable metrics-server
```

### 2. Build the images inside minikube

The manifests use the local images `taskmanager-backend:1.0` and `taskmanager-frontend:1.0` with `imagePullPolicy: IfNotPresent`, so they must exist inside the cluster's Docker daemon:

```bash
eval $(minikube docker-env)
docker build -t taskmanager-backend:1.0 ./backend
docker build -t taskmanager-frontend:1.0 ./frontend
```

### 3. Create the secret

The real `secrets.yaml` is ignored by Git. Create it from the example and change the values:

```bash
cp kubernetes/config/secrets.example.yaml kubernetes/config/secrets.yaml
```

### 4. Apply the manifests in order

The order matters: each step depends on the previous ones.

```bash
kubectl apply -f kubernetes/namespace/namespace.yaml
kubectl apply -f kubernetes/config/configmap.yaml -f kubernetes/config/secrets.yaml
kubectl apply -f kubernetes/storage/storageclass.yaml
kubectl apply -f kubernetes/storage/pv.yaml
kubectl apply -f kubernetes/storage/postgres-pvc.yaml
kubectl apply -f kubernetes/database/
kubectl apply -f kubernetes/backend/
kubectl apply -f kubernetes/frontend/
kubectl apply -f kubernetes/networking/
```

### 5. Check that everything is running

```bash
kubectl get all,pvc,hpa,ingress -n k8s-lab
kubectl rollout status deployment/backend -n k8s-lab
```

All Pods should be `Running` and the PVC should be `Bound`. Check the backend health endpoint:

```bash
kubectl port-forward svc/backend 8000:8000 -n k8s-lab
curl http://localhost:8000/health
```

## Access the application

**Through the Ingress** (host `taskmanager.local`):

```bash
echo "$(minikube ip) taskmanager.local" | sudo tee -a /etc/hosts
```

With the Docker driver on Linux, macOS or Windows, run `minikube tunnel` in another terminal and map `taskmanager.local` to `127.0.0.1` instead. Then open <http://taskmanager.local>.

**Through the NodePort** (frontend only, no Ingress):

```bash
minikube service frontend-nodeport -n k8s-lab --url
```

## Try the autoscaler

In one terminal, watch the HPA:

```bash
kubectl get hpa -n k8s-lab -w
```

In another, generate load against the backend:

```bash
kubectl run load --rm -it --restart=Never --image=busybox -n k8s-lab -- \
  /bin/sh -c "while true; do wget -q -O- http://backend:8000/health; done"
```

When the CPU use goes above the target, the backend scales up from 3 replicas toward 6.

## Try the self-healing

```bash
kubectl delete pod -l app=backend -n k8s-lab --wait=false
kubectl get pods -n k8s-lab -w
```

Kubernetes creates new Pods to keep the Deployment at its desired number of replicas.

## Check that the data survives

```bash
kubectl delete pod postgres-0 -n k8s-lab
kubectl get pods -n k8s-lab -w
```

The new `postgres-0` Pod mounts the same PersistentVolumeClaim, so the data is still there. To inspect the files on the node:

```bash
minikube ssh
ls /data/postgres
```

## Concepts practiced

- **Declarative configuration:** every object is a YAML file applied with `kubectl apply`, so the whole lab can be rebuilt from this repository.
- **Labels and selectors:** Services find their Pods through labels such as `app: backend`.
- **Service discovery:** the backend reaches the database by the Service name `postgres` through the cluster DNS.
- **Configuration and secrets:** a ConfigMap and a Secret are injected with `envFrom`, so the same image runs with different settings.
- **Persistent storage:** StorageClass, PersistentVolume and PersistentVolumeClaim keep the database data outside the Pod.
- **Stateful workloads:** a StatefulSet with a headless Service gives the database a stable identity.
- **Health checks:** startup, readiness and liveness probes on the backend; readiness and liveness probes on the frontend and the database.
- **Resource management:** CPU and memory requests and limits on the backend, which also allow the autoscaler to work.
- **External access:** an NGINX Ingress with path-based routing and a NodePort Service.
- **Autoscaling:** a Horizontal Pod Autoscaler driven by CPU use.

## Useful debugging commands

```bash
kubectl describe pod <pod-name> -n k8s-lab      # events and probe failures
kubectl logs <pod-name> -n k8s-lab              # application logs
kubectl get events -n k8s-lab --sort-by=.lastTimestamp
kubectl diff -f kubernetes/ --recursive         # differences between the files and the cluster
```

## Clean up

```bash
kubectl delete namespace k8s-lab
kubectl delete pv postgres-pv
kubectl delete storageclass postgres-storage
```

## Security notes

- `kubernetes/config/secrets.yaml` is listed in `.gitignore`. Only `secrets.example.yaml` is committed.
- The credentials in this lab are examples for a local cluster. A Kubernetes Secret is only base64-encoded, not encrypted, so a real deployment would use an external secrets manager or encryption at rest.

## Author

**Anderson Ortiz**, Software Engineering student at Universidad de Oriente (UNIVO), El Salvador.

[GitHub](https://github.com/AnderOrtiz)