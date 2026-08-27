# 架构说明

本文描述当前 POC 已实现的模块边界、数据一致性策略和可演进方向。采集源仍是 Spring Boot 内部定时模拟任务，不是真实 PLC、MQTT 或工业网关。

## 1. 模块职责

### Web

| 模块 | 职责 |
| --- | --- |
| `src/App.vue` | 页面编排、选中设备、面板切换和报警操作衔接 |
| `src/composables/useRealtimeControl.ts` | REST 初始化、SSE 连接、设备/报警增量合并、连接状态与操作中的状态 |
| `src/composables/useWorkstationScene.ts` | Three.js 场景创建、设备模型、点选、聚焦、状态材质同步与资源释放 |
| `src/services/api.ts` | API Base URL、请求封装、统一错误解析、报警命令 |
| `src/services/realtime.ts` | 遥测转趋势点和 30 点滑动窗口 |
| `src/components/*` | 设备详情、遥测趋势、报警中心和 3D 容器 |

### Server

| 模块 | 职责 |
| --- | --- |
| `device` | 设备快照、遥测查询、遥测写入和每设备 120 点裁剪 |
| `alarm` | 报警查询、指派、确认、关闭、状态机校验与持久化 |
| `realtime` | 模拟遥测/报警生成、SSE 订阅者管理和事件广播 |
| `common` | 健康检查、404/400 异常类型和统一 JSON 错误响应 |
| `config` | 开发环境 CORS 配置 |
| `resources` | SQLite schema、种子数据和运行参数 |

## 2. 领域模型

### Device

`Device` 是设备当前快照，主要字段包括：

- 标识：`id`、`code`、`name`、`type`。
- 展示状态：`running`、`warning`、`fault`、`offline`。
- 3D 布局：`position` 与 `rotationY`。
- 当前指标：温度、压力、电压、负载、日产量、最近维护时间。
- 连接语义：`online` 明确表示设备是否在线。

当前模拟任务只为在线设备生成遥测；前端收到待处理报警时，会把非故障、非离线设备的展示状态提升为告警色。这是 POC 的界面联动策略，不是完整设备状态推导引擎。

### Telemetry

`Telemetry` 是带时间戳的单设备采样：

```text
deviceId + timestamp + temperature + pressure + voltage + load
```

- SQLite 为每台设备保留最近 120 条。
- REST 可按 `limit=1..120` 读取，响应按时间升序。
- Web 为每台设备保留最近 30 个趋势点，仅绘制温度和压力两条线。

### Alarm

`Alarm` 表示可处置事件，包含级别、关联设备、标题、描述、发生时间、状态和责任人。

- 级别：`critical`、`warning`、`info`。
- 状态：`pending`、`acknowledged`、`closed`。
- 责任人：当前请求校验只接受“张工”或“李工”，用于演示指派流程。
- SQLite 保存操作结果；模拟任务默认每 25 个 tick 生成一条报警（1.2 秒周期下约 30 秒），最多保留 12 条，达到上限时删除最早一条。频率和上限可通过 `app.realtime.alarm-every-ticks`、`app.realtime.max-alarms` 配置。

## 3. REST 与 SSE 一致性策略

系统采用“**REST 快照 + SSE 增量**”模型：

1. Web 启动时先通过 REST 并行加载设备、各设备遥测历史和报警列表，建立完整可渲染快照。
2. 初始化成功后连接 `/api/events`，接收 `telemetry` 与 `alarm` 事件。
3. `telemetry` 按 `deviceId` 更新当前指标并追加到 30 点趋势窗口。
4. `alarm` 按 `id` upsert 后重新按发生时间倒序排列。
5. 报警 POST 返回更新后的实体，同时服务端广播同一个更新后的报警对象；前端 upsert 是幂等的，不会重复增加记录。

当前实现没有事件序列号、断点续传或 `Last-Event-ID` 补偿。短暂断线后 EventSource 会自动重连，但断线期间错过的事件不会逐条重放；用户手动点击“重新连接”会重新执行 REST 初始化，从 SQLite 恢复当前快照。这是 POC 的一致性边界。

## 4. 报警状态机

```mermaid
stateDiagram-v2
    [*] --> pending
    pending --> pending: assign（张工 / 李工）
    pending --> acknowledged: acknowledge
    acknowledged --> acknowledged: assign（张工 / 李工）
    acknowledged --> closed: close
    closed --> [*]
```

服务端规则：

- 只有 `pending` 可以确认。
- 只有 `acknowledged` 可以关闭。
- `pending` 和 `acknowledged` 可以指派。
- `closed` 不可再指派。
- 非法流转返回 HTTP 400；未知报警返回 HTTP 404。

状态校验位于服务端事务方法中，前端按钮可减少误操作，但不能替代服务端约束。

## 5. 异常与重连策略

### HTTP

服务端将参数错误、非法状态流转、未知资源等转换为统一 JSON：

```json
{
  "timestamp": "2026-08-24T10:00:00+08:00",
  "status": 400,
  "error": "Bad Request",
  "message": "只有待处理报警可以确认",
  "path": "/api/alarms/example/acknowledge"
}
```

Web 将非 2xx 响应解析为 `ApiClientError`，保留状态码和后端详情；网络不可达时使用状态码 `0` 表示客户端连接失败。

### SSE

- 建连时状态为 `connecting`，成功后为 `connected`。
- `EventSource.onerror` 触发后，前三次内显示 `reconnecting`，连续错误达到阈值后显示 `offline`。
- 浏览器原生 EventSource 负责自动重连；界面不会切换为本地 mock 数据。
- 手动重试会关闭旧连接，重新执行 REST 初始化，再创建新的 EventSource。
- 组件卸载时关闭 EventSource，避免连接泄漏。

服务端使用 `SseEmitter` 保存订阅者；完成、超时和错误都会移除 emitter，单个客户端发送失败不会阻止其他客户端接收。

## 6. 为什么选择 SSE

当前实时需求主要是“服务端持续向页面推送遥测与报警”，业务命令仍然通过 REST POST 完成，因此 SSE 更匹配当前通信方向：

- 基于标准 HTTP，浏览器原生 `EventSource` 可直接消费。
- 自带断线重连语义，客户端代码比维护 WebSocket 心跳和双向协议更少。
- 事件可以按 `telemetry`、`alarm` 命名，足够表达当前增量更新。
- 报警操作使用 REST，更容易沿用 HTTP 状态码、参数校验和统一错误结构。

SSE 不是所有场景的固定答案。若后续需要浏览器高频双向控制、二进制数据、复杂订阅协议，或目标小程序平台不支持 EventSource，则应评估 WebSocket、MQTT over WebSocket 或平台网关。

## 7. 小程序复用 REST API（规划）

小程序尚未实现，规划上复用现有资源模型与报警命令：

- 设备列表/详情：复用 `/api/devices` 与 `/api/devices/{id}`。
- 遥测历史：复用 `/api/devices/{id}/telemetry`，移动端按需降低点数。
- 报警列表/筛选/处置：复用 `/api/alarms` 及 assign、acknowledge、close。
- 数据契约：抽取 OpenAPI 文档或共享 schema，避免 Web 与小程序各自猜测字段。
- 实时能力：先验证平台对 SSE 的支持；不支持时可短轮询报警与指标，或由统一实时网关转换为平台支持的通道。

复用 API 不等于直接暴露当前无鉴权接口。小程序接入前必须增加认证、授权、审计和生产 CORS/域名配置。

## 8. 安全与生产演进建议

以下均为建议，不是当前已实现能力：

1. **认证授权**：接入 OIDC/OAuth2 或企业身份源，按工厂、产线、设备和操作配置 RBAC。
2. **操作审计**：记录操作者、来源、前后状态、时间和关联工单，报警命令增加幂等键或版本检查。
3. **输入与接口保护**：生产 CORS 白名单、CSRF 策略、速率限制、请求体大小限制和统一 API 版本。
4. **数据层**：将 SQLite 替换为受管关系数据库或时序存储，补充迁移、备份、恢复、保留策略和索引监控。
5. **采集层**：增加 MQTT/PLC 适配器、点位映射、质量码、设备时间校正、离线缓存和断点续传。
6. **实时可靠性**：事件 ID、可恢复游标、消息代理、消费者监控和慢客户端治理。
7. **可观测性**：结构化日志、指标、Trace、健康探针、SLO 和告警通知。
8. **传输与密钥**：TLS、反向代理、环境隔离、密钥托管和依赖漏洞扫描。
