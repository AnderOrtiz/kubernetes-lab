```
kubernetes-lab/
│
├── frontend/
│
├── backend/
│
├── database/
│
└── kubernetes/
    │
    ├── namespace/
    │   └── namespace.yaml
    │
    ├── config/
    │   ├── configmap.yaml
    │   └── secrets.yaml
    │
    ├── storage/
    │   ├── pv.yaml
    │   ├── pvc.yaml
    │   └── storageclass.yaml
    │
    ├── database/
    │   ├── statefulset.yaml
    │   └── service.yaml
    │
    ├── backend/
    │   ├── deployment.yaml
    │   └── service.yaml
    │
    ├── frontend/
    │   ├── deployment.yaml
    │   └── service.yaml
    │
    └── networking/
        ├── ingress.yaml
        └── nodeport.yaml
```