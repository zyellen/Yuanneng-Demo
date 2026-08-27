# 锂电设备集中管控全栈 POC

一个面向锂电制造设备监控场景的全栈可视化 POC：用 Vue 3 + Three.js 呈现 3D 数字孪生工位，用 Spring Boot 提供 REST、SSE 与 SQLite 报警处置持久化。

> **项目边界**：当前遥测与报警由后端定时任务模拟生成，用于验证集中管控界面、实时链路和报警闭环；项目**没有连接真实 PLC、MQTT Broker 或工业网关**，也不将未实现的小程序、权限系统或历史回放描述为已完成功能。

## 功能亮点

- **3D 数字孪生**：程序化构建 6 类工业设备，支持旋转、缩放、平移、Raycaster 点选、状态着色和设备聚焦。
- **REST + SSE 实时链路**：REST 加载设备、遥测历史和报警快照，SSE 持续推送遥测与报警增量事件。
- **实时趋势**：展示温度、压力两条 SVG 趋势线，前端每台设备保留最近 30 个点。
- **报警闭环与持久化**：支持指派、确认、关闭；状态按 `pending → acknowledged → closed` 流转，结果写入 SQLite。
- **异常定位**：点击报警可同步选中对应设备，并将 Three.js 相机观察目标聚焦到设备。
- **断线可见**：后端不可用或 SSE 中断时展示连接中、重连或离线状态，不用前端 mock 数据伪装在线。

## 技术栈

| 层次 | 技术 | 用途 |
| --- | --- | --- |
| Web | Vue 3.5、TypeScript 5.6、Vite 6 | 页面、状态组合与构建 |
| 3D | Three.js 0.170、OrbitControls、GLTFLoader | 场景、交互、程序化设备模型 |
| 实时可视化 | 原生 EventSource、SVG | SSE 消费与温度/压力趋势 |
| Server | Java 21、Spring Boot 3.4.2 | REST、SSE、参数校验、统一异常 |
| Data | Spring JDBC、SQLite | 设备快照、遥测窗口、报警持久化 |
| Test | Node Test Runner、MockMvc | 前端服务测试与后端 API 集成测试 |
| Engineering | Maven 3.9、pnpm 9.15.0、GitHub Actions | 构建、验证与质量门禁 |

## 系统架构

```mermaid
flowchart LR
    User[浏览器用户] --> Web[Vue 3 + Three.js Web\nlocalhost:4173]
    Web -- REST 查询/报警操作 --> API[Spring Boot REST API\nlocalhost:8080]
    API -- SSE telemetry/alarm --> Web
    API <--> DB[(SQLite\n设备/遥测/报警)]
    Simulator[后端模拟采集任务] --> API
    Mini[后续小程序\n规划中] -. 复用 REST API .-> API
    PLC[真实 MQTT / PLC\n未接入] -. 后续替换模拟采集 .-> API
```

### 核心数据流

```mermaid
sequenceDiagram
    autonumber
    participant Web as Vue / Three Web
    participant API as Spring Boot
    participant DB as SQLite
    participant Sim as 模拟采集任务

    Web->>API: GET /api/devices
    API->>DB: 查询设备快照
    DB-->>API: Device[]
    API-->>Web: 200 Device[]
    Web->>API: GET telemetry / alarms
    API->>DB: 查询最近历史与报警
    DB-->>API: Telemetry[] / Alarm[]
    API-->>Web: 200 初始化数据
    Web->>API: GET /api/events
    API-->>Web: SSE connected
    loop 每轮模拟采集
        Sim->>DB: 写入遥测并维护每设备 120 点
        Sim->>API: 发布 telemetry / alarm
        API-->>Web: SSE telemetry / alarm
    end
    Web->>API: POST assign / acknowledge / close
    API->>DB: 校验状态并持久化
    DB-->>API: 更新后的 Alarm
    API-->>Web: 200 Alarm
    API-->>Web: SSE alarm
```

更完整的职责划分、状态机和演进思路见 [架构说明](docs/ARCHITECTURE.md)。

## 目录结构

```text
.
├── src/                         # Vue、Three.js、API 与实时控制代码
├── scripts/
│   ├── dev.sh                   # 同时启动前后端
│   ├── reset-demo.sh            # 重置本地演示数据库
│   ├── verify.sh                # 本地质量门禁
│   └── run-tests.mjs            # 前端测试入口
├── server/
│   ├── src/main/java/...        # REST、SSE、领域服务与仓储
│   ├── src/main/resources/      # 配置、SQLite schema 和种子数据
│   ├── src/test/java/...        # MockMvc 集成测试
│   └── data/                    # 本地 SQLite 文件目录（数据库不提交）
├── docs/                        # 架构与 API 示例
├── .github/workflows/ci.yml     # 前后端并行 CI
├── package.json                 # 前端命令与 pnpm 版本声明
└── pnpm-lock.yaml               # 前端依赖锁文件
```

## 环境要求

| 工具 | 版本 |
| --- | --- |
| Java | 21 |
| Maven | 3.9+ |
| Node.js | 22 |
| pnpm | 9.15.0 |

### macOS 安装 Java 21

使用 Homebrew 安装，不需要修改仓库文件：

```bash
brew install openjdk@21
export JAVA_HOME="/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home"
export PATH="$JAVA_HOME/bin:$PATH"
java -version
```

Intel Mac 的 Homebrew 通常位于 `/usr/local`，也可以让系统查找已安装的 JDK：

```bash
export JAVA_HOME="$(/usr/libexec/java_home -v 21)"
export PATH="$JAVA_HOME/bin:$PATH"
```

启用仓库声明的 pnpm 版本：

```bash
corepack enable
corepack prepare pnpm@9.15.0 --activate
```

## 5 分钟启动

先进入仓库根目录并安装前端依赖：

```bash
corepack enable
corepack prepare pnpm@9.15.0 --activate
pnpm install --frozen-lockfile
```

**终端 A：启动后端**

```bash
cd server
mvn spring-boot:run
```

**终端 B：启动 Web**

```bash
pnpm dev
```

浏览器访问：<http://127.0.0.1:4173>  
后端健康检查：<http://127.0.0.1:8080/api/health>

也可以从仓库根目录同时启动两个进程：

```bash
bash scripts/dev.sh
```

演示前如需恢复 6 台设备和 6 条初始报警，请先停止后端，再从任意目录执行：

```bash
bash /path/to/threejs-demo/scripts/reset-demo.sh
```

在仓库根目录可直接执行 `bash scripts/reset-demo.sh`。脚本只清理本地 SQLite 数据，不会自动启动服务。

默认 API 地址为 `http://127.0.0.1:8080`。如需覆盖，可复制 `.env.example` 为 `.env.local` 后修改；真实 `.env` 不提交。

## 测试与构建

一键执行与 CI 对齐的本地验证：

```bash
bash scripts/verify.sh
```

也可分别执行：

```bash
# 后端
cd server
mvn test
mvn package

# 前端（仓库根目录）
pnpm install --frozen-lockfile
pnpm test
pnpm typecheck
pnpm build
```

当前已验证：后端 `mvn test` 通过 9 个测试（原有 8 个 API/异常处理测试，加 1 个配置校验单元测试），`mvn package` 通过；前端 `pnpm test` 通过 3 个测试，`pnpm typecheck` 与 `pnpm build` 通过。

测试覆盖范围：

- 健康检查、设备列表/详情、未知设备 404。
- 遥测 `limit` 的 `1..120` 校验、历史查询与错误响应。
- 报警筛选、指派参数校验、`pending → acknowledged → closed` 合法流转及非法重复关闭。
- 前端统一 API 错误解析、报警 POST 请求格式、30 点趋势窗口裁剪。

GitHub Actions 在推送到 `main` 或针对 `main` 的 Pull Request 上并行执行前后端验证，不包含部署和密钥。

## API 摘要

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/health` | 健康检查 |
| GET | `/api/devices` | 全部设备当前快照 |
| GET | `/api/devices/{id}` | 单台设备详情 |
| GET | `/api/devices/{id}/telemetry?limit=30` | 最近 `1..120` 条遥测，时间升序 |
| GET | `/api/alarms?status=pending` | 报警列表与可选状态过滤 |
| POST | `/api/alarms/{id}/assign` | 指派给张工或李工 |
| POST | `/api/alarms/{id}/acknowledge` | 确认待处理报警 |
| POST | `/api/alarms/{id}/close` | 关闭已确认报警 |
| GET | `/api/events` | SSE：`connected`、`telemetry`、`alarm` |

接口字段、错误结构和 SSE 事件见 [Server README](server/README.md)，可复制命令见 [API Examples](docs/API_EXAMPLES.md)。

## 1–2 分钟演示顺序

1. 打开首页，指出 6 台设备的运行、告警、故障、离线状态及右上角实时连接状态。
2. 拖拽旋转场景并点击设备，展示 3D 选中框、地面光环、详情联动和视角聚焦。
3. 切换“实时遥测”，观察指标刷新以及温度、压力两条趋势线向前滚动。
4. 打开“报警中心”，按状态筛选；点击报警定位设备，依次演示指派、确认、关闭。
5. 停止后端，展示 Web 的重连/离线提示；恢复服务后由浏览器 EventSource 自动重连。
6. 收尾说明：当前采集是后端模拟，下一步才是接入真实 MQTT/PLC 和扩展小程序。

## 性能与工程设计

- **模型不重建**：设备集合变化时复用已有 Three.js 根节点，仅同步位置、旋转和状态材质；只有新增/删除设备才创建或释放对象。
- **双层数据窗口**：前端趋势固定保留 30 点，SQLite 每台设备最多保留最近 120 条遥测，限制长期运行时的数据增长。
- **连接生命周期**：重新初始化和 Vue 卸载时主动 `EventSource.close()`；浏览器负责 SSE 断线重连，界面连续失败后明确显示离线。
- **WebGL 资源释放**：卸载时取消 RAF、断开 `ResizeObserver`、移除 DOM 事件，并 dispose Controls、Geometry、Material、Renderer 和 WebGL context。
- **渲染负载约束**：像素比上限为 2，设备主体使用基础几何体和极小内嵌 glTF，不依赖远程模型或纹理。

这些是面向当前 POC 的约束与资源治理，不代表已完成大规模设备接入或高并发压测。

## 局限与下一步

- **小程序**：规划复用 REST API，移动端实时能力需结合平台限制选择轮询、SSE 代理或 WebSocket 网关；当前未实现。
- **RBAC**：补充用户、角色、数据权限、操作审计与认证授权；当前接口无登录鉴权。
- **批次与历史回放**：增加批次、工单、时间范围查询、降采样与历史曲线回放；当前仅保留短窗口遥测。
- **真实 MQTT/PLC**：以采集适配层替换模拟任务，处理点位映射、质量码、断线缓存、幂等和设备时钟；当前未接入。
- **生产化**：外置数据库、可观测性、限流、备份恢复、TLS、配置与密钥管理均需在部署前补齐。

## License

[MIT](LICENSE)
