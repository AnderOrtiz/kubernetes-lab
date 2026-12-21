# Kubernetes Cheat Sheet — Task Manager Lab

> [!info] Propósito
> Guía de consulta rápida para recordar cómo definir recursos de Kubernetes, qué función cumple cada objeto y cómo interpretar sus manifiestos YAML.
>
> **Proyecto:** Task Manager (React + TypeScript + FastAPI + PostgreSQL)  
> **Namespace:** `k8s-lab`  
> **Entorno:** Minikube

---

# 1. Namespace

## Definición

Un **Namespace** es un mecanismo de Kubernetes que permite organizar y aislar lógicamente los recursos dentro de un mismo clúster.

Permite separar aplicaciones, entornos y equipos sin necesidad de crear un clúster diferente.

## ¿Para qué lo utilizamos?

En este laboratorio utilizamos `k8s-lab` para mantener nuestros recursos separados de los que ya existen en el namespace `default`.

Por ejemplo:

- `default`: recursos existentes.
- `k8s-lab`: nuestra aplicación Task Manager.
- `ingress-nginx`: componentes del controlador Ingress.

## Archivo: `namespace/namespace.yaml`

```yaml
apiVersion: v1
kind: Namespace
metadata:
  name: k8s-lab
```

### Explicación de las líneas

| Línea | Explicación |
|---|---|
| `apiVersion: v1` | Versión de la API de Kubernetes que utilizamos para crear este objeto. |
| `kind: Namespace` | Indica el tipo de recurso que queremos crear. |
| `metadata` | Contiene los metadatos del recurso. |
| `name: k8s-lab` | Nombre que tendrá nuestro Namespace. |

### Comandos útiles

```bash
# Crear un Namespace
kubectl create namespace k8s-lab

# Aplicar el manifiesto
kubectl apply -f namespace/namespace.yaml

# Listar Namespaces
kubectl get namespaces

# Consultar un Namespace
kubectl describe namespace k8s-lab

# Eliminar un Namespace
kubectl delete namespace k8s-lab
```

> [!warning] Precaución
> Eliminar un Namespace también elimina los recursos que contiene. No lo hagas si quieres conservar tu aplicación.

---

# 2. ConfigMap

## Definición

Un **ConfigMap** es un objeto de Kubernetes que permite almacenar información de configuración que no es confidencial.

Permite separar la configuración del código y de las imágenes de los contenedores.

## ¿Para qué lo utilizamos?

En nuestro laboratorio almacenamos información necesaria para que PostgreSQL y posteriormente el backend conozcan los parámetros de conexión.

Ejemplos:

- Nombre de la base de datos.
- Dirección del servidor.
- Puerto de conexión.
- Configuraciones de la aplicación.

## Archivo: `config/configmap.yaml`

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: taskmanager-config
  namespace: k8s-lab
data:
  POSTGRES_DB: taskmanager
  POSTGRES_HOST: postgres
  POSTGRES_PORT: "5432"
```

### Explicación de las líneas

| Línea | Explicación |
|---|---|
| `apiVersion: v1` | Versión de la API para crear un ConfigMap. |
| `kind: ConfigMap` | Define que crearemos un ConfigMap. |
| `metadata` | Contiene los metadatos del recurso. |
| `name` | Nombre del ConfigMap. |
| `namespace` | Namespace donde se creará. |
| `data` | Sección donde definimos las variables de configuración. |
| `POSTGRES_DB` | Nombre de la base de datos. |
| `POSTGRES_HOST` | Nombre DNS del Service de PostgreSQL. |
| `POSTGRES_PORT` | Puerto de PostgreSQL. Se escribe como texto. |

### Concepto importante: `data`

Los valores de `data` son cadenas de texto.

Por eso escribimos:

```yaml
POSTGRES_PORT: "5432"
```

Aunque represente un número, Kubernetes lo almacena como texto dentro del ConfigMap.

### Comandos útiles

```bash
# Crear o actualizar
kubectl apply -f config/configmap.yaml

# Listar ConfigMaps
kubectl get configmaps -n k8s-lab

# Consultar su contenido
kubectl describe configmap taskmanager-config -n k8s-lab

# Mostrar el YAML
kubectl get configmap taskmanager-config -n k8s-lab -o yaml
```

> [!tip] Consejo
> Si necesitas cambiar una dirección, un puerto o un nombre de base de datos, puedes modificar el ConfigMap sin reconstruir la imagen del contenedor. Recuerda que los Pods que reciben variables de entorno no actualizan automáticamente esas variables cuando cambia el ConfigMap: normalmente tendrás que recrearlos.

---

# 3. Secret

## Definición

Un **Secret** es un objeto de Kubernetes diseñado para almacenar información confidencial.

Su estructura es similar a la de un ConfigMap, pero está destinado a datos como:

- Contraseñas.
- Tokens.
- Credenciales.
- Certificados.
- Claves de acceso.

## ¿Para qué lo utilizamos?

En nuestro laboratorio guardamos las credenciales de PostgreSQL.

La aplicación necesita estas credenciales para conectarse a la base de datos, pero no queremos incluirlas directamente en el código o en la imagen Docker.

## Archivo: `config/secrets.yaml`

```yaml
apiVersion: v1
kind: Secret
metadata:
  name: taskmanager-secrets
  namespace: k8s-lab
type: Opaque
stringData:
  POSTGRES_USER: labuser
  POSTGRES_PASSWORD: labpassword
```

### Explicación de las líneas

| Línea | Explicación |
|---|---|
| `apiVersion: v1` | Versión de la API de Kubernetes. |
| `kind: Secret` | Indica que crearemos un Secret. |
| `metadata` | Contiene los metadatos. |
| `name` | Nombre del Secret. |
| `namespace` | Namespace donde se creará. |
| `type: Opaque` | Indica un Secret genérico para almacenar datos arbitrarios. |
| `stringData` | Permite escribir los valores directamente como texto. |
| `POSTGRES_USER` | Usuario de PostgreSQL. |
| `POSTGRES_PASSWORD` | Contraseña de PostgreSQL. |

### Diferencia entre `data` y `stringData`

**Con `stringData`:**

```yaml
stringData:
  POSTGRES_PASSWORD: labpassword
```

Escribimos el valor directamente.

**Con `data`:**

```yaml
data:
  POSTGRES_PASSWORD: bGFicGFzc3dvcmQ=
```

Debemos proporcionar el valor codificado en Base64.

> [!warning] Seguridad
> Base64 no es cifrado. Un Secret tampoco garantiza por sí mismo que los datos estén protegidos en reposo. En producción debes configurar cifrado de Secrets en etcd, permisos RBAC adecuados y evitar almacenar credenciales reales en repositorios Git.

### Comandos útiles

```bash
# Aplicar el Secret
kubectl apply -f config/secrets.yaml

# Listar Secrets
kubectl get secrets -n k8s-lab

# Consultar metadatos
kubectl describe secret taskmanager-secrets -n k8s-lab

# Mostrar el contenido codificado
kubectl get secret taskmanager-secrets -n k8s-lab -o yaml
```

---

# 4. PersistentVolumeClaim (PVC)

## Definición

Un **PersistentVolumeClaim (PVC)** es una solicitud de almacenamiento realizada por una aplicación dentro de Kubernetes.

El PVC solicita capacidad y características de almacenamiento. Kubernetes busca o aprovisiona un PersistentVolume (PV) que satisfaga esa solicitud.

## ¿Para qué lo utilizamos?

PostgreSQL necesita almacenar información de manera persistente.

Si el Pod se elimina o se recrea, queremos que los datos permanezcan disponibles.

Para ello, nuestro PostgreSQL utiliza un PVC.

## Relación entre PVC y PV

- **PVC:** solicitud de almacenamiento.
- **PV:** recurso que proporciona el almacenamiento.
- **Pod:** consume el almacenamiento mediante el PVC.

```text
Pod de PostgreSQL
       |
       v
PersistentVolumeClaim
       |
       v
PersistentVolume
       |
       v
Almacenamiento
```

## Archivo: `storage/postgres-pvc.yaml`

```yaml
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: postgres-pvc
  namespace: k8s-lab
spec:
  accessModes:
    - ReadWriteOnce

  resources:
    requests:
      storage: 1Gi
```

### Explicación de las líneas

| Línea | Explicación |
|---|---|
| `apiVersion: v1` | Versión de la API para crear un PVC. |
| `kind: PersistentVolumeClaim` | Define que crearemos una solicitud de almacenamiento. |
| `metadata` | Contiene los metadatos. |
| `name` | Nombre del PVC. |
| `namespace` | Namespace donde se creará. |
| `spec` | Define las características solicitadas. |
| `accessModes` | Define cómo se podrá acceder al volumen. |
| `ReadWriteOnce` | Permite montar el volumen en modo lectura/escritura desde un único nodo. |
| `resources` | Define los recursos de almacenamiento solicitados. |
| `requests` | Indica la cantidad mínima de almacenamiento que solicitamos. |
| `storage: 1Gi` | Solicita 1 GiB de almacenamiento. |

### Modos de acceso

| Modo | Significado |
|---|---|
| `ReadWriteOnce (RWO)` | Lectura y escritura desde un único nodo. |
| `ReadOnlyMany (ROX)` | Solo lectura desde múltiples nodos. |
| `ReadWriteMany (RWX)` | Lectura y escritura desde múltiples nodos. |
| `ReadWriteOncePod (RWOP)` | Lectura y escritura desde un único Pod. |

> [!important] Importante
> Los modos de acceso disponibles dependen del proveedor de almacenamiento. `ReadWriteOnce` no significa necesariamente que solo un Pod pueda montar el volumen: varios Pods del mismo nodo pueden llegar a compartirlo.

### StorageClass y aprovisionamiento dinámico

En nuestro PVC no especificamos:

```yaml
storageClassName: standard
```

¿Por qué?

Porque nuestro clúster tiene una StorageClass predeterminada.

Puedes comprobarlo con:

```bash
kubectl get storageclass
```

Kubernetes utiliza esa StorageClass para aprovisionar dinámicamente un PV que satisfaga nuestra solicitud.

### Comandos útiles

```bash
# Crear el PVC
kubectl apply -f storage/postgres-pvc.yaml

# Consultar PVC
kubectl get pvc -n k8s-lab

# Consultar PV
kubectl get pv

# Consultar detalles
kubectl describe pvc postgres-pvc -n k8s-lab

# Consultar StorageClasses
kubectl get storageclass
```

### Estados del PVC

| Estado | Significado |
|---|---|
| `Pending` | Todavía no se ha asociado a un PV. |
| `Bound` | Se ha asociado correctamente a un PV. |
| `Lost` | El volumen asociado ya no está disponible. |

---

# 5. Service

## Definición

Un **Service** es un objeto de Kubernetes que proporciona un punto de acceso estable a un conjunto de Pods.

Los Pods pueden cambiar de IP cuando se recrean. El Service permite acceder a ellos utilizando una dirección estable y DNS interno.

## ¿Para qué lo utilizamos?

En nuestro laboratorio utilizamos Services para permitir la comunicación entre los componentes.

Por ejemplo:

```text
Frontend -> Backend -> PostgreSQL
```

El backend no necesita conocer la IP del Pod de PostgreSQL. Puede conectarse mediante:

```text
postgres:5432
```

## Tipos principales de Service

| Tipo | Función |
|---|---|
| `ClusterIP` | Expone el Service dentro del clúster. |
| `NodePort` | Expone el Service mediante un puerto de los nodos. |
| `LoadBalancer` | Solicita un balanceador externo compatible con el entorno. |
| `ExternalName` | Asocia el Service con un nombre DNS externo. |

---

## 5.1 Service ClusterIP normal

Este Service proporciona una IP virtual estable dentro del clúster.

Las conexiones realizadas a su DNS se dirigen hacia los Pods que coinciden con el selector y están disponibles.

### Archivo: `database/service.yaml`

Primer documento:

```yaml
apiVersion: v1
kind: Service
metadata:
  name: postgres
  namespace: k8s-lab
spec:
  selector:
    app: postgres
  ports:
    - name: postgres
      port: 5432
      targetPort: 5432
  type: ClusterIP
```

### Explicación de las líneas

| Línea | Explicación |
|---|---|
| `apiVersion: v1` | Versión de la API. |
| `kind: Service` | Define un Service. |
| `metadata` | Contiene los metadatos. |
| `name: postgres` | Nombre DNS del Service. |
| `namespace` | Namespace donde se crea. |
| `spec` | Define el comportamiento del Service. |
| `selector` | Busca Pods que coincidan con las etiquetas indicadas. |
| `app: postgres` | Selecciona Pods que tengan la etiqueta `app=postgres`. |
| `ports` | Define los puertos expuestos. |
| `name` | Nombre descriptivo del puerto. |
| `port: 5432` | Puerto mediante el cual se accede al Service. |
| `targetPort: 5432` | Puerto del contenedor al que se dirige el tráfico. |
| `type: ClusterIP` | Expone el Service únicamente dentro del clúster. |

### Diferencia entre `port` y `targetPort`

```yaml
ports:
  - port: 5432
    targetPort: 5432
```

- `port`: puerto del Service.
- `targetPort`: puerto del Pod o contenedor de destino.

Pueden ser diferentes.

Ejemplo:

```yaml
ports:
  - port: 8080
    targetPort: 8000
```

En ese caso, los clientes acceden al Service por el puerto `8080`, pero el tráfico llega al contenedor por el puerto `8000`.

---

## 5.2 Service Headless

Un **Headless Service** es un Service que no tiene una IP virtual de ClusterIP.

Se define utilizando:

```yaml
clusterIP: None
```

Su principal utilidad en nuestro laboratorio es proporcionar identidad de red estable a los Pods del StatefulSet.

### Segundo documento: `database/service.yaml`

```yaml
apiVersion: v1
kind: Service
metadata:
  name: postgres-headless
  namespace: k8s-lab
spec:
  clusterIP: None
  selector:
    app: postgres
  ports:
    - name: postgres
      port: 5432
      targetPort: 5432
```

### Explicación de las líneas

| Línea | Explicación |
|---|---|
| `apiVersion: v1` | Versión de la API. |
| `kind: Service` | Define un Service. |
| `metadata` | Contiene los metadatos. |
| `name` | Nombre del Service Headless. |
| `namespace` | Namespace donde se crea. |
| `spec` | Define su configuración. |
| `clusterIP: None` | Evita que Kubernetes asigne una IP virtual al Service. |
| `selector` | Selecciona los Pods que tengan `app: postgres`. |
| `ports` | Define el puerto del Service. |
| `port` | Puerto publicado por el Service. |
| `targetPort` | Puerto del contenedor de destino. |

### Diferencias entre ambos Services

| Característica | ClusterIP | Headless |
|---|---|---|
| IP virtual | Sí | No |
| DNS | Resuelve al Service | Puede resolver directamente a los Pods |
| Balanceo mediante IP virtual | Sí | No |
| Identidad individual de Pods | No es su propósito | Sí, especialmente con StatefulSet |
| Uso en nuestro proyecto | Conexión del backend | Identidad de red del StatefulSet |

### DNS interno de Kubernetes

Un Service puede resolverse mediante:

```text
nombre-service
```

O mediante su nombre completo:

```text
nombre-service.namespace.svc.cluster.local
```

Para nuestro proyecto:

```text
postgres.k8s-lab.svc.cluster.local
```

Un Pod gestionado por nuestro StatefulSet también puede tener un DNS estable como:

```text
postgres-0.postgres-headless.k8s-lab.svc.cluster.local
```

### Comandos útiles

```bash
# Consultar Services
kubectl get services -n k8s-lab

# Consultar detalles
kubectl describe service postgres -n k8s-lab

# Consultar endpoints
kubectl get endpoints -n k8s-lab

# Consultar EndpointSlices
kubectl get endpointslices -n k8s-lab
```

> [!tip] Consejo
> Si un Service no consigue comunicarse con ningún Pod, comprueba primero que su `selector` coincida con las etiquetas de los Pods.

---

# 6. StatefulSet

## Definición

Un **StatefulSet** es un controlador de Kubernetes diseñado para administrar aplicaciones que necesitan identidad estable, nombres predecibles y almacenamiento persistente.

Es especialmente útil para aplicaciones con estado, como:

- PostgreSQL.
- MongoDB.
- MySQL.
- Sistemas distribuidos que requieren identidades estables.

## Diferencia entre Deployment y StatefulSet

| Característica | Deployment | StatefulSet |
|---|---|---|
| Identidad estable | No garantizada | Sí |
| Nombres predecibles | No | Sí |
| Orden de creación | No es su propósito | Sí, según la configuración |
| Almacenamiento individual | No lo proporciona automáticamente | Puede utilizar `volumeClaimTemplates` |
| Uso habitual | Aplicaciones stateless | Aplicaciones stateful |

## ¿Para qué lo utilizamos?

Utilizamos un StatefulSet para ejecutar PostgreSQL.

Esto nos permite tener un Pod con un nombre predecible:

```text
postgres-0
```

También vinculamos el StatefulSet con un Service Headless para proporcionar identidad DNS estable.

## Archivo: `database/statefulset.yaml`

```yaml
apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: postgres
  namespace: k8s-lab

spec:
  serviceName: postgres-headless
  replicas: 1

  selector:
    matchLabels:
      app: postgres

  template:
    metadata:
      labels:
        app: postgres

    spec:
      containers:
        - name: postgres
          image: postgres:17-alpine
          imagePullPolicy: IfNotPresent

          ports:
            - containerPort: 5432
              name: postgres

          envFrom:
            - configMapRef:
                name: taskmanager-config
            - secretRef:
                name: taskmanager-secrets

          volumeMounts:
            - name: postgres-storage
              mountPath: /var/lib/postgresql/data

          readinessProbe:
            exec:
              command:
                - sh
                - -c
                - pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB"
            initialDelaySeconds: 10
            periodSeconds: 5

          livenessProbe:
            exec:
              command:
                - sh
                - -c
                - pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB"
            initialDelaySeconds: 30
            periodSeconds: 10

      volumes:
        - name: postgres-storage
          persistentVolumeClaim:
            claimName: postgres-pvc
```

## Explicación de las líneas

### A. Identificación del recurso

```yaml
apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: postgres
  namespace: k8s-lab
```

| Línea | Explicación |
|---|---|
| `apiVersion: apps/v1` | API que contiene el recurso StatefulSet. |
| `kind: StatefulSet` | Tipo de recurso que queremos crear. |
| `metadata` | Información del recurso. |
| `name` | Nombre del StatefulSet. |
| `namespace` | Namespace donde se desplegará. |

### B. Configuración del StatefulSet

```yaml
spec:
  serviceName: postgres-headless
  replicas: 1
```

| Línea | Explicación |
|---|---|
| `spec` | Define el estado deseado del StatefulSet. |
| `serviceName` | Service Headless asociado al StatefulSet. |
| `replicas` | Cantidad de Pods que queremos ejecutar. |

Con `replicas: 1`, Kubernetes administra un Pod:

```text
postgres-0
```

### C. Selector

```yaml
selector:
  matchLabels:
    app: postgres
```

Define qué etiquetas deben tener los Pods administrados por el StatefulSet.

En este caso:

```text
app=postgres
```

El selector debe coincidir con las etiquetas de la plantilla.

### D. Plantilla del Pod

```yaml
template:
  metadata:
    labels:
      app: postgres
```

`template` define cómo serán los Pods que creará el StatefulSet.

`labels` establece las etiquetas que tendrán esos Pods.

Estas etiquetas también permiten que los Services los encuentren mediante sus selectores.

### E. Contenedor

```yaml
spec:
  containers:
    - name: postgres
      image: postgres:17-alpine
      imagePullPolicy: IfNotPresent
```

| Línea | Explicación |
|---|---|
| `containers` | Lista de contenedores que ejecutará el Pod. |
| `name` | Nombre del contenedor. |
| `image` | Imagen Docker que utilizará. |
| `imagePullPolicy` | Define cuándo Kubernetes debe descargar la imagen. |

Valores habituales de `imagePullPolicy`:

| Valor | Comportamiento |
|---|---|
| `Always` | Intenta descargar la imagen cada vez que inicia el contenedor. |
| `IfNotPresent` | Descarga la imagen si no existe localmente. |
| `Never` | No intenta descargarla. |

### F. Puertos

```yaml
ports:
  - containerPort: 5432
    name: postgres
```

Define el puerto que utiliza el contenedor.

PostgreSQL utiliza normalmente el puerto `5432`.

`containerPort` documenta el puerto del contenedor y puede ser utilizado por otros recursos como referencia. No publica por sí solo el puerto fuera del Pod.

### G. Variables de entorno

```yaml
envFrom:
  - configMapRef:
      name: taskmanager-config
  - secretRef:
      name: taskmanager-secrets
```

Permite importar todas las variables definidas en un ConfigMap y un Secret.

En nuestro caso, PostgreSQL recibe:

```text
POSTGRES_DB
POSTGRES_HOST
POSTGRES_PORT
POSTGRES_USER
POSTGRES_PASSWORD
```

`configMapRef` importa la configuración no confidencial.

`secretRef` importa las credenciales.

### H. Montaje del almacenamiento

```yaml
volumeMounts:
  - name: postgres-storage
    mountPath: /var/lib/postgresql/data
```

| Línea | Explicación |
|---|---|
| `volumeMounts` | Define los volúmenes que se montarán dentro del contenedor. |
| `name` | Nombre del volumen que se va a montar. |
| `mountPath` | Ruta interna del contenedor donde se montará. |

En PostgreSQL, esta ruta almacena los datos de la base de datos.

### I. Readiness Probe

```yaml
readinessProbe:
  exec:
    command:
      - sh
      - -c
      - pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB"
  initialDelaySeconds: 10
  periodSeconds: 5
```

La **Readiness Probe** determina si el contenedor está listo para recibir tráfico.

| Línea | Explicación |
|---|---|
| `readinessProbe` | Define la comprobación de disponibilidad. |
| `exec` | Ejecuta un comando dentro del contenedor. |
| `command` | Comando que se ejecutará. |
| `pg_isready` | Herramienta de PostgreSQL para comprobar si acepta conexiones. |
| `initialDelaySeconds` | Espera inicial antes de comenzar las comprobaciones. |
| `periodSeconds` | Intervalo entre comprobaciones. |

Si la prueba falla, Kubernetes marca el Pod como no preparado y evita enviarle tráfico mediante Services normales.

### J. Liveness Probe

```yaml
livenessProbe:
  exec:
    command:
      - sh
      - -c
      - pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB"
  initialDelaySeconds: 30
  periodSeconds: 10
```

La **Liveness Probe** comprueba si el contenedor sigue funcionando correctamente.

Si falla repetidamente, Kubernetes puede reiniciar el contenedor.

**Diferencia para recordar:**

- Readiness: ¿puede recibir tráfico?
- Liveness: ¿debe seguir ejecutándose o necesita reiniciarse?

### K. Asociación del volumen con el PVC

```yaml
volumes:
  - name: postgres-storage
    persistentVolumeClaim:
      claimName: postgres-pvc
```

| Línea | Explicación |
|---|---|
| `volumes` | Declara los volúmenes disponibles para el Pod. |
| `name` | Nombre que identifica el volumen. |
| `persistentVolumeClaim` | Indica que el volumen utilizará un PVC. |
| `claimName` | Nombre del PVC que queremos utilizar. |

El nombre `postgres-storage` debe coincidir con el definido en `volumeMounts`.

Así conectamos:

```text
Pod
 |
 +-- volumeMounts
        |
        +-- postgres-storage
                 |
                 +-- volumes
                        |
                        +-- postgres-pvc
```

## Comandos útiles

```bash
# Crear o actualizar el StatefulSet
kubectl apply -f database/statefulset.yaml

# Consultar StatefulSets
kubectl get statefulsets -n k8s-lab

# Consultar Pods
kubectl get pods -n k8s-lab

# Consultar detalles
kubectl describe statefulset postgres -n k8s-lab

# Consultar logs
kubectl logs postgres-0 -n k8s-lab

# Acceder al contenedor
kubectl exec -it postgres-0 -n k8s-lab -- sh

# Eliminar el StatefulSet
kubectl delete statefulset postgres -n k8s-lab
```

> [!warning] Persistencia
> Eliminar un StatefulSet no significa necesariamente que se elimine su PVC. Los volúmenes persistentes tienen un ciclo de vida independiente. No elimines el PVC si quieres conservar los datos.

---

# 7. Aplicar los manifiestos

Una vez creados los archivos, podemos aplicar los recursos individualmente:

```bash
kubectl apply -f namespace/namespace.yaml

kubectl apply -f config/

kubectl apply -f storage/

kubectl apply -f database/
```

También podemos aplicar todos los manifiestos de una carpeta recursivamente:

```bash
kubectl apply -R -f kubernetes/
```

> [!tip] Buena práctica
> Para este laboratorio, es conveniente aplicar los manifiestos por etapas. Así podemos comprobar que cada recurso funciona antes de crear el siguiente.

---

# 8. Comandos generales de diagnóstico

Estos comandos serán útiles durante todo el laboratorio.

## Consultar recursos

```bash
# Todos los recursos habituales de un Namespace
kubectl get all -n k8s-lab

# Pods
kubectl get pods -n k8s-lab

# Services
kubectl get services -n k8s-lab

# ConfigMaps
kubectl get configmaps -n k8s-lab

# Secrets
kubectl get secrets -n k8s-lab

# PVC
kubectl get pvc -n k8s-lab

# PV
kubectl get pv

# StatefulSets
kubectl get statefulsets -n k8s-lab
```

## Inspeccionar recursos

```bash
# Obtener información detallada
kubectl describe pod postgres-0 -n k8s-lab

# Ver logs
kubectl logs postgres-0 -n k8s-lab

# Ver eventos del Namespace
kubectl get events -n k8s-lab --sort-by=.metadata.creationTimestamp

# Mostrar el manifiesto actual
kubectl get statefulset postgres -n k8s-lab -o yaml
```

## Ejecutar comandos dentro de un Pod

```bash
# Abrir una terminal
kubectl exec -it postgres-0 -n k8s-lab -- sh

# Ejecutar un comando sin abrir una terminal
kubectl exec postgres-0 -n k8s-lab -- pg_isready
```

---

# 9. Resumen de los objetos estudiados

| Objeto | ¿Qué hace? | Uso en nuestro laboratorio |
|---|---|---|
| Namespace | Organiza y separa recursos. | `k8s-lab` |
| ConfigMap | Almacena configuración no confidencial. | Configuración de PostgreSQL. |
| Secret | Almacena información confidencial. | Usuario y contraseña de PostgreSQL. |
| PVC | Solicita almacenamiento persistente. | `postgres-pvc`. |
| PV | Proporciona almacenamiento. | Volumen asociado al PVC. |
| Service ClusterIP | Proporciona acceso interno estable. | `postgres`. |
| Service Headless | Permite descubrir Pods directamente por DNS. | `postgres-headless`. |
| StatefulSet | Administra Pods con identidad estable. | `postgres-0`. |

---

# 10. Mapa mental de relaciones

```text
Namespace: k8s-lab
|
+-- ConfigMap
|     |
|     +-- taskmanager-config
|
+-- Secret
|     |
|     +-- taskmanager-secrets
|
+-- Storage
|     |
|     +-- PersistentVolumeClaim
|             |
|             +-- PersistentVolume
|
+-- Database
      |
      +-- Service: postgres
      |      |
      |      +-- Acceso interno de la aplicación
      |
      +-- Service: postgres-headless
      |      |
      |      +-- Identidad DNS del StatefulSet
      |
      +-- StatefulSet: postgres
             |
             +-- Pod: postgres-0
                    |
                    +-- ConfigMap
                    +-- Secret
                    +-- PVC
```

> [!success] Idea principal
> Kubernetes utiliza diferentes objetos para resolver responsabilidades distintas: organización, configuración, seguridad, almacenamiento, conectividad y ejecución.
>
> Entender cómo se relacionan estos objetos es mucho más importante que memorizar sus manifiestos.
