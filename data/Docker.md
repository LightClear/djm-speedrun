# Docker 答辩参考答案

每题 15 分。先用自己的话作答，再对照要点。项目示例取自 G04 智能排班助手课程版，代码和命令为答辩速记片段。

示例中的尖括号表示需要替换的参数。重建、回滚等命令会改变运行状态，应在演练环境中按实际情况使用。

可对照 Kubernetes 文档复习 [RWO 访问模式](https://kubernetes.io/docs/concepts/storage/persistent-volumes/#access-modes)、[HPA 指标](https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/)和 [Secret](https://kubernetes.io/docs/concepts/configuration/secret/)。凭据泄漏后的处理顺序可查阅 [GitHub 的敏感数据处置指南](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository)。

## A01 容器与虚拟机有什么区别？

### 精简版

1. 虚拟机虚拟硬件，各有内核。
2. 容器隔离进程，共享宿主内核。
3. namespace 隔离视图，cgroup 限资源。
4. G04 三服务分容器，启动快、开销小。

### 完整版

1. 虚拟机通过虚拟化层获得虚拟硬件，每台虚拟机运行自己的操作系统内核。
2. 容器本质上是隔离的进程，同一 Linux 主机上的 Linux 容器共享该主机内核，镜像主要提供用户空间文件。
3. 容器用 namespace 隔离进程、网络等视图，用 cgroup 约束资源，通常启动更快、额外占用更少。
4. 虚拟机适合需要独立内核的环境。G04 的 Nginx、Java 和 MySQL 各装入一个容器，共享主机资源并独立更新。

```sh
# 在 Linux Docker 主机上比较宿主机与容器的内核版本
uname -r
docker run --rm alpine:3.21 uname -r
# 同一内核，仍能给容器单独设置资源限制
docker run --rm --memory=128m --cpus=0.5 alpine:3.21 echo ok
```

## A02 镜像为什么分层？容器的可写层有什么特点？

### 精简版

1. 镜像由只读层叠加。
2. 共享层省存储，缓存加快构建和拉取。
3. 每个容器有独立可写层，改动互不影响。
4. 停机仍保留，删容器就丢，MySQL 要挂卷。

### 完整版

1. 镜像由可复用的只读文件系统层叠加而成，每层记录相对前一层的文件变化。
2. 相同基础层能被不同镜像共享，构建时未受变更影响的步骤可复用缓存，拉取时也能复用已有层。
3. 每个容器叠加独立可写层，改动不会写回原镜像，也不会改变其他容器的文件视图。
4. 停止再启动同一容器时可写层还在，删除容器后这层随之消失，因此 G04 把数据库目录挂到独立卷。

```sh
# 看只读镜像各层，再观察文件只写入当前容器
docker image history alpine:3.21
docker run --name layer-demo alpine:3.21 sh -c 'echo hello > /demo.txt'
docker diff layer-demo            # A /demo.txt 表示新增
docker run --rm alpine:3.21 test ! -e /demo.txt  # 新容器没有该文件
```

## A03 CMD 与 ENTRYPOINT 有什么区别？

### 精简版

1. ENTRYPOINT 定主程序。
2. CMD 给默认命令或参数。
3. exec 形式下运行参数替换 CMD，改主程序用 --entrypoint。
4. G04 固定 java -jar，启动时可追加配置。

### 完整版

1. ENTRYPOINT 指定容器启动时执行的主程序，CMD 提供默认命令或默认参数。
2. 两者都用 exec 数组形式时，CMD 的内容接在 ENTRYPOINT 后面。只有 CMD 时它自己提供完整默认命令。
3. `docker run 镜像 参数` 会替换 CMD，保留 exec 形式的 ENTRYPOINT。要改主程序可用 `--entrypoint`。
4. G04 后端用 `ENTRYPOINT ["java", "-jar", "app.jar"]`，启动时追加的 Spring Boot 参数传给应用。

```dockerfile
FROM eclipse-temurin:21-jre
COPY app.jar /app.jar
ENTRYPOINT ["java", "-jar", "/app.jar"]
CMD ["--server.port=8080"]
# docker run demo --server.port=9090
# 实际执行 java -jar /app.jar --server.port=9090
```

## A04 什么是构建上下文？.dockerignore 起什么作用？

### 精简版

1. build 最后的路径决定构建上下文。
2. COPY 从上下文根目录找文件。
3. .dockerignore 排除无关文件，减小传输和缓存失效。
4. 排除 node_modules，保留锁文件。

### 完整版

1. 构建上下文是本次构建能从本地引用的文件集合，`docker build -f backend/Dockerfile backend` 的上下文是最后的 backend。
2. COPY 的源路径相对上下文根目录解析，不能越过边界随意取上级文件。
3. `.dockerignore` 在发送上下文前排除文件，减少传输量和无关变动导致的缓存失效。
4. 前端可排除 node_modules、dist、.git 和本地密钥文件，同时保留 package-lock.json 等构建必需品。

```sh
# 最后的 frontend 是上下文，COPY package.json 从此目录取文件
docker build -f frontend/Dockerfile -t g04-web:check frontend
# 查看被排除的文件模式，例如 node_modules、dist、.git
cat frontend/.dockerignore
```

## A05 多阶段构建解决什么问题？本组如何使用？

### 精简版

1. 多个 FROM 分开构建和运行。
2. COPY --from 只取产物，减小镜像。
3. 前端 Node 构建 dist，交 Nginx 托管。
4. 后端 Maven 打 JAR，JRE 21 运行。

### 完整版

1. 一个 Dockerfile 写多个 FROM，给构建阶段命名，用 `COPY --from=build` 只取运行需要的产物。
2. 编译器、依赖缓存和源码留在构建阶段，通常能缩小运行镜像，减少运行环境中多余的工具。
3. G04 前端用 Node 24 执行 npm ci 和 npm run build，把 dist 交给 Nginx 1.28 提供静态服务。
4. 后端用 Maven 和 JDK 21 打包，复制 JAR 到 Java 21 JRE 镜像，以用户 10001 启动。

```dockerfile
# 前端示例：Node 构建，Nginx 运行
FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:1.28-alpine
COPY --from=build /app/dist /usr/share/nginx/html
```

## A06 Volume 与 Bind Mount 有什么区别？MySQL 为什么要用数据卷？

### 精简版

1. Volume 由 Docker 按卷名管理。
2. Bind Mount 绑定宿主路径，依赖权限和目录。
3. MySQL 挂载 /var/lib/mysql。
4. 重建接回原卷保数据，仍需备份。

### 完整版

1. 具名 Volume 由 Docker 管理，按卷名挂载，生命周期独立于容器，常用来存数据库文件。
2. Bind Mount 把指定宿主机路径映射进容器，便于直接编辑配置或源码，依赖该机器的路径和权限。
3. MySQL 在 /var/lib/mysql 写数据，挂载后重建容器并接回原卷就能继续读取。
4. G04 使用 `g04-mysql-data:/var/lib/mysql`。持久化仍要配合备份，删除卷或误改数据都会造成损失。

```yaml
# Compose 挂载片段
services:
  g04-mysql:
    image: mysql:8.4
    volumes:
      - g04-mysql-data:/var/lib/mysql  # Docker 管理的卷
      - ./my.cnf:/etc/mysql/conf.d/my.cnf:ro  # 宿主机配置文件
volumes:
  g04-mysql-data: {}
```

## A07 Compose 中服务之间如何通过服务名通信？为什么 Backend 和 MySQL 不映射到宿主机端口？

### 精简版

1. 同一网络按服务名解析容器地址。
2. 后端连 g04-mysql:3306，不能用 localhost。
3. 前端 Nginx 转发到 g04-backend:8080。
4. 仅发布前端 80，减少暴露和端口冲突。

### 完整版

1. 同一 Compose 网络内，服务名由内置 DNS 解析，服务间使用目标容器的监听端口。
2. G04 三个服务都连到 g04-net，后端通过 `g04-mysql:3306` 连接数据库，容器中的 localhost 指向自身。
3. 浏览器访问宿主机 80，前端 Nginx 将 /api/ 转发给 `g04-backend:8080`，浏览器无需解析内部服务名。
4. 只有前端需要发布端口。后端和数据库保留内部访问，减少外部暴露与端口冲突，仍须配置认证。

```yaml
# Compose 网络示例，三者共享默认网络
services:
  g04-frontend:
    image: g04-web:v1
    ports: ["80:80"] # 仅前端对外发布
  g04-backend:
    image: g04-api:v1
    environment:
      T34_DB_URL: jdbc:mysql://g04-mysql:3306/ctts_g04
  g04-mysql:
    image: mysql:8.4
```

## A08 depends_on 与 healthcheck 各解决什么问题？

### 精简版

1. depends_on 管启动顺序，短写不保证就绪。
2. healthcheck 定期探测健康。
3. service_healthy 让后端等数据库健康。
4. 运行中断线仍需应用重试。

### 完整版

1. `depends_on` 描述服务依赖和启动次序，短写法只能等到依赖容器启动。
2. `healthcheck` 定期在容器内执行检查，按结果和重试次数标记健康状态。
3. 长写法 `condition: service_healthy` 让依赖方等到目标通过健康检查再启动。
4. G04 后端等 MySQL 健康，前端等后端健康。运行中数据库仍可能短暂中断，应用还需处理断线和重试。

```yaml
# Compose 依赖片段，先确认 MySQL 服务已响应
services:
  g04-mysql:
    image: mysql:8.4
    healthcheck:
      test: ["CMD", "mysqladmin", "ping", "-h", "127.0.0.1"]
      interval: 5s
      retries: 12
  g04-backend:
    image: g04-api:v1
    depends_on:
      g04-mysql:
        condition: service_healthy
```

## A09 Pod、Deployment、ReplicaSet 是什么关系？

### 精简版

1. Pod 是最小调度单位，容器共享网络。
2. ReplicaSet 按标签维持副本数。
3. Deployment 管副本集和版本更新。
4. 删一个后端 Pod，副本集会补建。

### 完整版

1. Pod 是 Kubernetes 调度和运行容器的基本单位，同 Pod 内的容器共享网络，可共享挂载卷。
2. ReplicaSet 按标签选择 Pod，比较期望数与实际数量，缺少时补建，多余时缩减。
3. Deployment 管理 ReplicaSet，声明副本数、Pod 模板和更新策略，模板变化时可创建新版本。
4. G04 后端默认两个副本。删除一个 Pod 后，所属 ReplicaSet 会补一个，新 Pod 的名称和 IP 可能不同。

```sh
# 查看副本数和控制器的归属关系
kubectl -n enterprise-g04 get deployment g04-backend
kubectl -n enterprise-g04 get rs -l app=g04-backend -o wide
kubectl -n enterprise-g04 get pods -l app=g04-backend \
  -o custom-columns=NAME:.metadata.name,OWNER:.metadata.ownerReferences[0].name
# OWNER 列显示管理各 Pod 的 ReplicaSet 名称
```

## A10 Deployment 的 selector 与 Pod 标签为什么必须匹配？

### 精简版

1. selector 选受管 Pod。
2. 模板标签必须满足选择条件，可有额外标签。
3. 不匹配时 API 拒绝创建。
4. G04 两处都用 app=g04-backend。

### 完整版

1. Deployment 的 selector 声明要管理哪组 Pod，template.metadata.labels 声明新 Pod 携带的标签。
2. 模板标签必须满足选择条件，否则控制器无法可靠识别自己创建的对象，API 会拒绝不匹配的清单。
3. 选择器要求的键值必须匹配，模板可以额外带版本标签。不同控制器应避免选择范围重叠。
4. G04 后端两处都含 `app: g04-backend`。可用 `kubectl get pods -l app=g04-backend --show-labels` 核对。

```yaml
# Deployment 的 spec 片段
selector:
  matchLabels:
    app: g04-backend
template:
  metadata:
    labels:
      app: g04-backend  # 包含 selector 要求的键值
      version: v2       # 可增加版本标签
```

## A11 Service 的 selector、port、targetPort 分别表示什么？

### 精简版

1. selector 按标签选后端 Pod。
2. port 是 Service 入口端口。
3. targetPort 是 Pod 目标端口，可用名称。
4. G04 后端 8080 转 8080，Pod 要就绪。

### 完整版

1. 对带 selector 的 Service，selector 匹配同一命名空间内提供服务的 Pod，控制器据此维护 EndpointSlice。
2. port 是客户端访问 Service 时使用的端口，targetPort 是转到 Pod 的实际端口或命名端口。
3. 例如 port 80、targetPort 8080，客户端请求服务的 80，应用要在 Pod 内监听 8080。
4. G04 后端 Service 选择 `app: g04-backend`，port 和 targetPort 都是 8080。Pod 还要就绪才能正常接流量。

```yaml
apiVersion: v1
kind: Service
metadata:
  name: backend-demo
spec:
  selector:
    app: g04-backend
  ports:
    - port: 80          # 其他 Pod 请求 backend-demo:80
      targetPort: 8080  # 后端进程实际监听 8080
```

## A12 ClusterIP 与 NodePort 有什么区别？

### 精简版

1. ClusterIP 提供集群内部稳定入口。
2. NodePort 额外开放节点端口。
3. 经节点 IP 和端口访问，需网络放行。
4. G04 由 Ingress 接入，数据库留在集群内。

### 完整版

1. ClusterIP 是默认 Service 类型，给集群内客户端提供稳定的虚拟 IP 和 DNS 入口。
2. NodePort 通常在 ClusterIP 基础上分配节点端口，可从可达的节点 IP 和该端口进入服务。
3. 节点端口默认范围为 30000–32767，实际能否访问还取决于网络、防火墙和集群配置。
4. G04 前端由 Ingress 接入，前后端与数据库 Service 均可用 ClusterIP，数据库无须另开节点端口。

```yaml
# Service 的 spec 示例
type: NodePort
selector:
  app: g04-frontend
ports:
  - port: 80         # Service 的集群内端口
    targetPort: 80   # 容器端口
    nodePort: 30080  # 通过节点 IP:30080 访问
# 改用 ClusterIP 时去掉 nodePort，并修改 type
```

## A13 Ingress 与 Service 是什么关系？Ingress Controller 起什么作用？

### 精简版

1. Service 给变化的 Pod 提供稳定入口。
2. Ingress 按域名和路径指向 Service。
3. Controller 监听规则并实际转发。
4. G04 先到前端，/api/ 再转后端。

### 完整版

1. Service 用稳定名称和端口屏蔽 Pod 的增删与地址变化。
2. Ingress 声明 HTTP 或 HTTPS 的主机名、路径与后端 Service 之间的路由关系。
3. Ingress Controller 监听规则并配置实际代理。只创建 Ingress 清单、没有匹配的控制器，流量不会自动转发。
4. G04 的 `g04.course.local/` 指向 g04-frontend 服务的 http 端口，再由前端 Nginx 把 /api/ 转给后端。

```yaml
# Ingress 的 spec 片段，交给 nginx 控制器处理
ingressClassName: nginx
rules:
  - host: g04.course.local
    http:
      paths:
        - path: /
          pathType: Prefix
          backend:
            service:
              name: g04-frontend
              port: { name: http }
```

## A14 ConfigMap 与 Secret 有什么区别？Base64 是否等于加密？

### 精简版

1. ConfigMap 存普通配置，Secret 存敏感值。
2. 都可通过环境变量或文件注入。
3. Base64 可逆，不提供保密性。
4. G04 密码用 Secret，限制读取且不提交 Git。

### 完整版

1. ConfigMap 保存普通配置，例如数据库地址、库名或开关，Secret 保存密码、签名密钥等敏感值。
2. 两者都可以通过环境变量或挂载文件交给 Pod，应用不需要把具体值打进镜像。
3. Secret 的 data 使用 Base64 编码，可以直接解码，不提供保密性。应限制读取权限，按需启用静态加密。
4. G04 的数据库用户名来自 g04-config，密码来自 g04-secret。带真实值的 Secret 清单不能提交到仓库。

```yaml
# 后端容器从两种资源读取配置，只引用键名
env:
  - name: T34_DB_USER
    valueFrom:
      configMapKeyRef: { name: g04-config, key: MYSQL_USER }
  - name: T34_DB_PASSWORD
    valueFrom:
      secretKeyRef: { name: g04-secret, key: mysql-password }
```

## A15 PV、PVC、StorageClass 分别是什么？

### 精简版

1. PV 提供集群存储资源。
2. PVC 在命名空间内申请容量和访问模式。
3. StorageClass 定义供应方式。
4. G04 预建 1Gi 的 PV，按类名、容量和 RWO 静态匹配。

### 完整版

1. PV 是集群级存储资源，描述实际存储、容量、访问模式和回收策略。
2. PVC 是命名空间中的存储申请，声明所需容量、访问模式和存储类。Pod 按申请名挂载。
3. StorageClass 描述存储供应方式和参数，支持由供应器按 PVC 动态创建 PV，也可预建 PV 静态匹配。
4. G04 预建 1Gi 的 g04-mysql-pv，PVC 以相同 g04-manual 类名和 RWO 模式匹配，再挂到 MySQL 数据目录。

```yaml
# 申请一个存储类名、容量和访问模式匹配的预建 PV
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: g04-mysql-pvc
  namespace: enterprise-g04
spec:
  storageClassName: g04-manual
  accessModes: [ReadWriteOnce]
  resources:
    requests:
      storage: 1Gi
```

## A16 RWO 表示什么？本组 MySQL 为什么使用 RWO 加 Recreate？

### 精简版

1. RWO 限单节点读写，同节点可有多个 Pod。
2. MySQL 数据目录应由单实例写入。
3. Recreate 先停旧再建新，避免并写但会短暂停服。
4. hostPath 要固定数据节点。

### 完整版

1. ReadWriteOnce 表示卷可以在一个节点上以读写方式挂载，同一节点上的多个 Pod 仍可能使用它。
2. MySQL 单实例的数据目录应避免两个进程同时写入，不能把 RWO 当作单 Pod 互斥锁。
3. G04 设置 replicas 为 1、更新策略为 Recreate。更新模板时先结束旧副本再创建新副本，代价是短暂停服。
4. 本组用 hostPath，数据跟着节点走，因此用 nodeSelector 固定到唯一数据节点，重建后检查原数据仍可查询。

```yaml
# MySQL Deployment 的 spec 片段
replicas: 1
strategy:
  type: Recreate  # 版本更新时先停止旧实例
template:
  spec:
    nodeSelector:
      g04.course.local/mysql-data: "true"
    volumes:
      - name: data
        persistentVolumeClaim:
          claimName: g04-mysql-pvc  # 访问模式为 ReadWriteOnce
```

## A17 readinessProbe 与 livenessProbe 失败后分别会怎样？

### 精简版

1. 就绪失败会停接新流量，不直接重启。
2. 恢复就绪后重新接流量。
3. 存活连续失败达阈值，容器按策略重启。
4. G04 用 health 查就绪，live 查存活。

### 完整版

1. readinessProbe 判断容器此刻能否接请求，持续失败后 Pod 变为未就绪，常规 Service 不再向它分发新流量。
2. 就绪失败本身不会重启容器，检查恢复后可以重新接流量。
3. livenessProbe 判断进程是否需要重启，连续失败达到阈值后 kubelet 终止该容器，按重启策略处理。
4. G04 后端就绪检查访问 /api/v1/health，存活检查访问 /api/v1/live。启动探针先给慢启动留时间，避免过早重启。

```yaml
# 后端容器配置片段
readinessProbe:
  httpGet: { path: /api/v1/health, port: 8080 }
  failureThreshold: 2  # 连续失败两次，停止接新流量
livenessProbe:
  httpGet: { path: /api/v1/live, port: 8080 }
  failureThreshold: 6  # 连续失败六次，按策略重启
```

## A18 requests 与 limits 有什么作用？为什么 HPA 需要 requests.cpu？

### 精简版

1. requests 供调度，limits 限制用量。
2. CPU 超限会限速，内存超限可能 OOM。
3. HPA 利用率用 CPU 实际值除以请求量。
4. G04 用 60m、申请 100m，利用率 60%。

### 完整版

1. requests 是申请量，调度器据此判断节点能否容纳 Pod，也影响资源竞争时的分配。
2. limits 是容器的资源上限，超过 CPU 限制可能被限速，内存超限可能触发 OOM 终止。
3. HPA 按 CPU 利用率扩缩时，用实际 CPU 用量相对 request 的比例判断负载，缺少相应 request 会使指标无法计算。
4. G04 后端每个容器申请 100m CPU，限制 500m。使用 60m 时相对申请量是 60%，正好对应 HPA 目标值。

```yaml
# 后端容器 resources 片段
resources:
  requests:
    cpu: 100m     # 使用 60m 时，利用率为 60%
    memory: 384Mi
  limits:
    cpu: 500m     # CPU 上限，不是利用率的分母
    memory: 768Mi
```

## A19 什么是滚动更新？rollout status、history、undo 各做什么？

### 精简版

1. 滚动更新逐步扩新副本、缩旧副本。
2. status 看进展，history 查修订。
3. undo 回退 Pod 模板，独立配置需另查。
4. 回退后验证就绪、健康和班表查询。

### 完整版

1. 滚动更新会逐步扩新 ReplicaSet、缩旧 ReplicaSet，借助就绪检查、maxSurge 和 maxUnavailable 控制可用副本。
2. `kubectl rollout status` 跟踪本次发布是否完成，不能替代业务验证。
3. `kubectl rollout history` 查看保留的修订，`undo` 恢复先前的 Pod 模板，也可指定修订号。
4. 回滚不会自动恢复独立修改的 ConfigMap 或数据库。G04 更新后还要验证健康接口和班表查询。

```sh
kubectl -n enterprise-g04 rollout status deployment/g04-backend
kubectl -n enterprise-g04 rollout history deployment/g04-backend
# 确认需要回滚后再执行
kubectl -n enterprise-g04 rollout undo deployment/g04-backend
kubectl -n enterprise-g04 rollout status deployment/g04-backend
```

## A20 手动 kubectl scale 与 HPA 有什么区别？

### 精简版

1. scale 手动指定期望副本数。
2. HPA 按指标在上下限内自动调整。
3. HPA 后续可能覆盖手动值。
4. G04 后端 2–4 副本，平均 CPU 目标 60%。

### 完整版

1. `kubectl scale` 直接修改期望副本数，适合人工演示或临时调整，不会根据后续负载主动变化。
2. HPA 定期读取指标，对比目标值，在最小和最大副本数之间调整工作负载的期望副本数。
3. 两者同时操作同一个 Deployment 时，手动值可能很快被 HPA 的下一轮计算覆盖。
4. G04 后端设置最少 2、最多 4、副本平均 CPU 利用率目标 60%。观察 `kubectl get hpa -w` 可以对照指标和副本变化。

```sh
# 演练环境中手动把期望数设为 3，HPA 仍可继续调整
kubectl -n enterprise-g04 scale deployment/g04-backend --replicas=3
# 对照 HPA 目标、当前指标和副本变化
kubectl -n enterprise-g04 describe hpa g04-backend-hpa
kubectl -n enterprise-g04 get hpa -w
```

## B01 Compose 中 MySQL 已配置 depends_on，Backend 启动仍报数据库连接失败，可能原因是什么？怎么处理？

### 精简版

1. 查依赖方向、启动日志和 MySQL 就绪时间。
2. 配健康检查与 service_healthy。
3. 核对服务名、3306、库名和凭据。
4. 后端加重试，测健康和查库接口。

### 完整版

1. 检查依赖方向，发起连接的 Backend 应依赖 MySQL。用 docker compose ps 和日志对照首次连接时间与数据库就绪时间。
2. 若数据库还在初始化，给 MySQL 配置有效的 healthcheck，并让后端等待 service_healthy。
3. 若已经就绪，检查同一网络、服务名 g04-mysql、端口 3306、库名和授权。连接拒绝和 Access denied 的原因不同。
4. 修正配置后重启受影响服务，验证健康接口和实际查库请求，保留连接重试以应对后续短暂中断。

```yaml
# 位于 services 下，g04-mysql 已声明 healthcheck
g04-backend:
  depends_on:
    g04-mysql:
      condition: service_healthy
```

## B02 删除并重建 MySQL 容器后业务数据丢失了，请分析原因并说明如何验证已修复。

### 精简版

1. 查 Mounts、卷名、挂载目录及连接的库。
2. 找回旧卷或恢复备份，空卷不能找回数据。
3. 固定挂到 /var/lib/mysql。
4. 测试库写记录，重建后按原 ID 查询。

### 完整版

1. 查旧、新容器的 Mounts。数据可能只写在旧容器可写层，或新容器挂了其他卷、挂错目录、连接到了其他库。
2. 先确认旧卷和备份仍在，停止对错误库的写入。有原卷就核对后接回，只有备份则恢复，已删除的可写层不会因新建卷自动恢复。
3. 让同一具名卷固定挂载到 /var/lib/mysql，避免使用会同时删除卷的清理选项。
4. 在隔离环境写一条可识别的记录，记下 ID，重建 MySQL 容器并等待健康，再查同一条记录和业务接口。

```sh
docker compose ps
docker inspect --format '{{json .Mounts}}' $(docker compose ps -q g04-mysql)
# 已核对挂载和备份后，在测试环境验证
docker compose up -d --force-recreate g04-mysql
```

## B03 docker build 报 COPY failed，你会检查什么？

### 精简版

1. 先判断 COPY 来自本地还是构建阶段。
2. 查上下文、路径大小写和 .dockerignore。
3. 核对阶段别名、工作目录及 dist 或 JAR。
4. 改正后重建，验证容器启动。

### 完整版

1. 看报错对应哪条 COPY，分清来源是本机构建上下文还是前一个构建阶段。
2. 核对构建命令最后的路径，确认源文件存在、大小写一致，且未被 .dockerignore 排除。
3. 跨阶段复制时核对阶段别名、WORKDIR、构建是否成功和产物实际名称。例如前端产物应在 /app/dist。
4. 修正路径或构建命令后重建，确认 COPY 成功，启动容器验证入口文件可访问。

```sh
docker build --progress=plain -f frontend/Dockerfile -t g04-web:check frontend
```

## B04 kubectl get endpoints 显示某 Service 没有 Endpoints，Pod 都是 Running，如何排查？

### 精简版

1. 查命名空间、Service 的 selector 与 Pod 标签。
2. Running 还要看 Ready 和探针。
3. 核对命名端口与实际监听。
4. 修正后看 EndpointSlice，再从集群内请求。

### 完整版

1. 先确认命名空间与 Service 名称，查看 selector，再查看 Pod 标签，排除选择器没有匹配任何 Pod。
2. Running 只说明运行阶段。检查 READY、readinessProbe 和事件，未就绪地址通常不会作为可用后端。
3. 核对命名 targetPort 是否存在，再检查程序是否在目标端口监听。普通数字端口配错也可能有端点但连不通。
4. 修正标签、探针或端口后检查 EndpointSlice 中地址与 ready 条件，再从集群内请求服务。

```sh
kubectl -n enterprise-g04 describe svc g04-backend
kubectl -n enterprise-g04 get pods --show-labels
kubectl -n enterprise-g04 get endpointslice -l kubernetes.io/service-name=g04-backend -o yaml
```

## B05 Backend Pod 处于 CrashLoopBackOff，请写出排查步骤，并说明何时需要 --previous。

### 精简版

1. 反复退出会触发重启退避，describe 查上次退出和事件。
2. 刚重启用 logs --previous 看前一实例。
3. 按证据修配置、依赖、内存或探针。
4. 查 Ready、重启数和接口。

### 完整版

1. CrashLoopBackOff 表示容器反复退出后进入重启退避。看 describe 中 Last State、退出码、重启次数与 Events。
2. 看当前实例日志。如果刚重启、新实例日志为空或只有初始化内容，用 --previous 取同一 Pod 内上一个容器实例的日志。
3. 按证据检查 Java 启动异常、数据库连接、配置键、OOMKilled 或存活探针误杀，针对原因修复或退回稳定版本。
4. 观察 READY 恢复、重启次数不再增加，再测健康和查询接口。

```sh
kubectl -n enterprise-g04 describe pod <Pod名>
kubectl -n enterprise-g04 logs <Pod名> -c backend --tail=100
kubectl -n enterprise-g04 logs <Pod名> -c backend --previous --tail=100
```

## B06 发布后 Pod 出现 ImagePullBackOff，请写出判断依据、可能原因和恢复办法。

### 精简版

1. 从 Events 确认镜像拉取失败。
2. 按报错查路径标签、凭据或节点网络。
3. 修正镜像和拉取配置，必要时回滚。
4. 核对实际版本、就绪副本和接口。

### 完整版

1. 查看 Pod 的 Events，确认 ErrImagePull 或 ImagePullBackOff，说明拉镜像失败且正在退避重试。
2. 根据提示分类。not found 查仓库路径和标签，unauthorized 查拉取凭据，timeout 查节点网络和仓库可达性。
3. 修正镜像名、凭据或网络。若用本地镜像，确认目标节点已有对应版本。影响服务时可先回滚稳定修订。
4. 用 rollout status 跟踪，检查新 Pod 的实际镜像、就绪数，再请求健康接口和业务接口。

```sh
kubectl -n enterprise-g04 describe pod <Pod名>
kubectl -n enterprise-g04 rollout history deployment/g04-backend
kubectl -n enterprise-g04 rollout undo deployment/g04-backend
kubectl -n enterprise-g04 rollout status deployment/g04-backend
```

## B07 PVC 一直 Pending，请写出你检查的资源和字段。

### 精简版

1. describe 看事件，区分缺卷、供应失败或等消费者。
2. 核对存储类、容量、访问模式和可用 PV。
3. G04 演练改为 1Gi、g04-manual。
4. 确认 Bound、挂载并读写验证。

### 完整版

1. 先看 PVC 的 Events，确认是找不到匹配卷、动态供应失败，还是 WaitForFirstConsumer 在等使用它的 Pod。
2. 对照 PVC 的 storageClassName、请求容量、accessModes、volumeMode 与 PV 的类名、容量、模式和是否已绑定。动态供应还要看 StorageClass 与供应器。
3. G04 的独立演练卷曾申请不存在的 g04-missing 和 5Gi。演练中提供 1Gi 的 g04-manual PV，并让演练申请与它匹配，保留业务库原卷。
4. 验证 PVC 和 PV 变为 Bound、Pod 成功挂载并 Ready，实际读写一次后再确认数据可读。

```sh
kubectl -n enterprise-g04 describe pvc g04-mysql-pvc
kubectl get pv
kubectl get storageclass
kubectl -n enterprise-g04 describe pod <Pod名>
```

## B08 Pod 是 Running 但 READY 为 0/1，会有什么现象？如何排查？

### 精简版

1. 0/1 表示容器未就绪，全部如此则无可用后端。
2. 查探针路径、端口、超时和日志。
3. 直测健康接口，修依赖或启动等待。
4. 确认 1/1、端点和入口请求。

### 完整版

1. Running 但 0/1 表示唯一容器还没就绪。其他副本可继续接流量，全部未就绪时服务可能没有可用后端。
2. describe 查看探针事件与启动时间，对照请求路径、端口、超时、启动探针和应用日志。
3. 直接测试 Pod 健康接口。路径错误就改探针，依赖异常就修数据库或配置，慢启动按实测调整等待时间。
4. 确认 1/1、EndpointSlice 可用，再走入口访问实际页面和接口。

```sh
kubectl -n enterprise-g04 describe pod <Pod名>
kubectl -n enterprise-g04 port-forward pod/<Pod名> 18080:8080
# 另一个终端
curl -i http://localhost:18080/api/v1/health
```

## B09 通过 Ingress 访问页面返回 502，请按 Ingress、Frontend、Backend Service、Backend 的顺序写出排查步骤。

### 精简版

1. Ingress 查域名、路径及上游日志。
2. 前端查首页、Nginx 日志和代理。
3. 后端服务查 DNS、端口及就绪端点。
4. 后端查监听、依赖和日志，修后从内到外复测。

### 完整版

1. Ingress 层先确认失败的是首页还是 API，核对 Host、路径、控制器日志及目标 g04-frontend:80，查清哪层返回了 502。
2. Frontend 层检查前端 Service 端点、Nginx 错误日志和静态首页。若只有 /api/ 失败，再核对 proxy_pass。
3. Backend Service 层从前端容器请求 g04-backend:8080，核对 DNS、Service 的端口、selector 和就绪端点。
4. Backend 层检查监听地址、探针和依赖错误。修复后从内到外分别验证首页和接口。

```sh
kubectl -n enterprise-g04 describe ingress g04-ingress
kubectl -n enterprise-g04 logs deployment/g04-frontend --tail=50
kubectl -n enterprise-g04 exec deployment/g04-frontend -- wget -qO- http://g04-backend:8080/api/v1/health
kubectl -n enterprise-g04 logs deployment/g04-backend --tail=50
```

## B10 前端页面能打开，但接口请求失败，你会检查哪些位置？

### 精简版

1. 浏览器查 URL、状态码、认证和响应体。
2. 核对 /api/ 与 Ingress、Nginx 转发。
3. 查后端端点、日志和数据库。
4. 修复后用原账号重放请求，对照页面。

### 完整版

1. 浏览器 Network 看请求 URL、方法、响应体和状态码。401/403 先查登录与授权，404 查路径，502 查代理上游。
2. 检查构建时的 API 地址，避免浏览器直接使用集群内部服务名或错误的 localhost。优先走同源 /api/。
3. 对照 Ingress 路径和前端 Nginx 转发规则，检查后端 Service、就绪端点、日志与数据库连接。
4. 修复后先测健康接口，再以有权限用户重放原查询，核对返回 JSON 和页面数据。

```sh
curl -i http://g04.course.local/api/v1/health
kubectl -n enterprise-g04 describe svc g04-backend
```

## B11 修改 ConfigMap 后，应用仍使用旧配置，可能是什么原因？如何让它生效？

### 精简版

1. 核对命名空间、名称、键和注入方式。
2. envFrom 要重建 Pod，普通卷更新后应用需重读。
3. subPath 不自动同步，滚动重启。
4. 查新副本、非敏感值和业务效果。

### 完整版

1. 确认修改的是正确命名空间、名称和键，查看 Deployment 通过环境变量还是卷挂载注入。
2. 通过 env 或 envFrom 注入的值在容器启动时确定。G04 后端使用 envFrom，更新配置后需要重建 Pod。
3. 普通卷挂载的文件通常会延迟更新，应用还需重新读取。subPath 挂载不会自动同步，可重建 Pod。
4. 确认新 Pod 就绪，只核对非敏感配置和实际业务行为，避免把全部环境变量打印出来。

```sh
kubectl -n enterprise-g04 describe configmap g04-config
kubectl -n enterprise-g04 rollout restart deployment/g04-backend
kubectl -n enterprise-g04 rollout status deployment/g04-backend
```

## B12 发布 v2 后探针失败，请说明先看什么、何时回滚、回滚后如何确认恢复。

### 精简版

1. 先看副本、Events、失败探针和 v2 日志。
2. 对比新旧路径、端口、配置和启动时间。
3. 持续失败影响业务就按历史修订回滚。
4. 核对镜像、Ready、错误率和原请求。

### 完整版

1. 先看发布进度、就绪副本和 Events，区分 startup、readiness 还是 liveness 失败，查 v2 日志。
2. 对照 v1 和 v2 的路径、端口、启动时间、依赖配置，判断只是正常预热还是持续失败。
3. 可用副本下降、业务受损或无法及时修复时，确认历史修订和兼容性，回滚到稳定版本。独立配置问题需另行恢复。
4. 核对实际镜像、READY、重启数、服务端点和错误率，走 Ingress 测健康与班表查询。

```sh
kubectl -n enterprise-g04 rollout history deployment/g04-backend
kubectl -n enterprise-g04 rollout undo deployment/g04-backend --to-revision=<稳定修订号>
kubectl -n enterprise-g04 rollout status deployment/g04-backend
```

## B13 高峰期 Backend 副本数一直是 2，HPA 没有扩容，请写出检查项。

### 精简版

1. 查 HPA 目标、上限和事件。
2. 指标未知就查 Metrics Server 和 CPU 请求量。
3. 看平均利用率是否持续超过 60%，排除等待数据库。
4. 期望已增则查调度，修后压测验证。

### 完整版

1. 查看 HPA 的 TARGETS、Conditions 和 Events，确认目标是 g04-backend，最大副本数大于 2。
2. 指标显示 unknown 时，用 top 检查资源指标是否可取，确认 Metrics Server 工作正常并检查各容器 CPU request。
3. G04 范围是 2 至 4，平均 CPU 利用率目标 60%。请求量高也可能只是在等数据库，观察持续负载、采样和容差。
4. 若期望数已增加而可用数没变，查新 Pod 调度、配额和探针。修复后在测试环境观察指标、期望数、Ready 和延迟。

```sh
kubectl -n enterprise-g04 describe hpa g04-backend-hpa
kubectl -n enterprise-g04 top pods --containers
kubectl -n enterprise-g04 get deployment,pods,hpa
```

## B14 Pod 被 OOMKilled，说明可能的原因和调整思路。

### 精简版

1. 查 OOMKilled 和节点事件，区分容器超限与节点压力。
2. 对比峰值和限制，排查泄漏、并发与大查询。
3. 给堆外留空间，优化后调资源。
4. 同负载复测内存与重启数。

### 完整版

1. describe 核对 Last State 的 Reason 是否为 OOMKilled，结合事件区分容器内存超限和节点内存压力，单凭退出码 137 不能定因。
2. 比较历史峰值与 limits，排查大批量查询、并发、缓存增长和内存泄漏。top 只能反映当前采样。
3. G04 后端的内存上限为 768Mi，Java 堆以外还要为线程栈、元空间等留空间。先改异常消耗，再按实测调整堆、requests 和 limits。
4. 在同类负载下复测，观察内存曲线、重启次数和业务延迟，确认没有再次被终止。

```sh
kubectl -n enterprise-g04 describe pod <Pod名>
kubectl -n enterprise-g04 top pods --containers
kubectl describe node <节点名>
```

## B15 故障修复后，除了 Pod 变成 Running，还需要用哪些证据证明业务已恢复？

### 精简版

1. 核对可用副本、就绪、重启数与事件。
2. 验证端点、健康接口和外部入口。
3. 用真实业务查询比对班次、工时与原数据。
4. 持续观察错误率、延迟和日志。

### 完整版

1. 检查 Deployment 可用副本等于期望数、Pod Ready、重启数稳定、Events 没有持续失败。
2. 检查 Service 有就绪端点，集群内请求健康接口，再从用户入口检查首页与 API。
3. 用合法账号验证一条关键业务，例如查询已发布班次，核对安排 ID、状态与预期工时，存储故障还要核对原数据。
4. 持续观察错误率、延迟、日志和资源使用。保留修复前后时间、命令输出与业务结果作为恢复证据。

```sh
kubectl -n enterprise-g04 get deploy,pods,endpointslice
curl -i http://g04.course.local/api/v1/health
```

## B16 发现数据库密码被写进了 Dockerfile 并已提交到仓库，说明你的处理思路。

### 精简版

1. 立即报告并轮换密码，停用旧值、查异常访问。
2. 移除明文，改用 Secret 注入，重建镜像。
3. 协调清理历史、日志、缓存和旧镜像。
4. 验证旧密码失效、新服务可查库，增加密钥扫描。

### 完整版

1. 把已提交的密码视为泄漏，立即通知负责人，轮换数据库凭据并停用旧值，排查异常访问和影响范围。
2. 移除 Dockerfile、构建参数和镜像层里的明文，改为运行时从受控 Secret 注入，重新构建并替换受影响镜像。
3. 检查 Git 历史、构建日志、缓存与镜像仓库中的残留，按团队流程限制访问并协调清理。删除最新文件无法撤销泄漏。
4. 验证旧凭据失效、新实例能正常查库，复查产物并加入提交前密钥扫描。下面仅引用已有 Secret 的键。

```yaml
env:
  - name: T34_DB_PASSWORD
    valueFrom:
      secretKeyRef:
        name: g04-secret
        key: mysql-password
```
