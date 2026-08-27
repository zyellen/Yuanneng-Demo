# Energy Control Server

设备集中管控演示项目的本地后端。服务为现有 Vue + Three.js 大屏和后续小程序提供同一套 REST API，并通过 SSE 推送模拟遥测与报警事件。

## 技术选型

- Java 21
- Spring Boot 3.4.2
- Spring Web、Validation、JDBC
- SQLite（本地文件持久化）
- MockMvc 集成测试

数据由后端定时任务模拟采集，不连接真实 PLC、MQTT 或工业网关。

默认每 1.2 秒执行一轮模拟采集，每 25 轮生成一条报警（约 30 秒），报警总量最多保留 12 条；达到上限后删除最早报警再插入新报警。可通过 `app.realtime.interval-ms`、`app.realtime.alarm-every-ticks` 和 `app.realtime.max-alarms` 覆盖这些值。

## 目录

```text
server/
├── data/                         # 本地 SQLite 文件目录
├── src/main/java/.../
│   ├── config/                   # CORS 等配置
│   ├── device/                   # 设备与遥测
│   ├── alarm/                    # 报警查询与处置
│   ├── realtime/                 # 模拟采集与 SSE
│   └── common/                   # 健康检查、统一异常
└── src/main/resources/
    ├── application.properties
    ├── schema.sql
    └── data.sql
```

## 运行

服务端口固定为 `8080`。请从 `server/` 目录执行：

```bash
export JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home
export PATH="$JAVA_HOME/bin:$PATH"
mvn spring-boot:run
```

也可以打包后运行：

```bash
export JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home
export PATH="$JAVA_HOME/bin:$PATH"
mvn package
java -jar target/energy-control-server-0.0.1-SNAPSHOT.jar
```

数据库默认创建在 `server/data/energy-control.db`。

## 测试

```bash
export JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home
export PATH="$JAVA_HOME/bin:$PATH"
mvn test
```

测试使用独立临时 SQLite 文件，不会读写 `server/data/energy-control.db`。

## REST API

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/health` | 健康检查，返回 `{"status":"UP"}` |
| GET | `/api/devices` | 查询全部设备当前状态 |
| GET | `/api/devices/{id}` | 查询单台设备，未知设备返回 404 |
| GET | `/api/devices/{id}/telemetry?limit=30` | 查询 1..120 条遥测历史，按时间升序 |
| GET | `/api/alarms` | 查询全部报警，按发生时间倒序 |
| GET | `/api/alarms?status=pending` | 按 `pending`、`acknowledged`、`closed` 筛选 |
| POST | `/api/alarms/{id}/acknowledge` | 将 `pending` 报警确认 |
| POST | `/api/alarms/{id}/close` | 将 `acknowledged` 报警关闭 |
| POST | `/api/alarms/{id}/assign` | 指派给张工或李工，请求体示例 `{"assignee":"张工"}` |
| GET | `/api/events` | 建立 SSE 实时事件连接 |

参数校验、未知资源和非法状态流转均返回统一 JSON 错误：

```json
{
  "timestamp": "2026-08-24T10:00:00+08:00",
  "status": 400,
  "error": "Bad Request",
  "message": "只有待处理报警可以确认",
  "path": "/api/alarms/example/acknowledge"
}
```

## SSE 事件

连接示例：

```bash
curl -N http://127.0.0.1:8080/api/events
```

遥测事件名为 `telemetry`：

```text
event:telemetry
data:{"deviceId":"cnc-01","timestamp":"2026-08-24T10:00:01+08:00","temperature":61.4,"pressure":0.76,"voltage":376.8,"load":87.0}
```

报警事件名为 `alarm`，数据为完整报警对象。定时生成报警以及确认、关闭、指派操作都会发布该事件：

```text
event:alarm
data:{"id":"alarm-...","level":"warning","deviceId":"cnc-01","title":"设备参数波动","description":"模拟采集发现参数接近预警边界。","occurredAt":"2026-08-24T10:00:08+08:00","status":"pending","assignee":null}
```

默认 `dev` profile 的 CORS 仅允许 `http://127.0.0.1:4173` 和 `http://localhost:4173` 发起 GET/POST 请求；切换到非 `dev` profile 后不会注册该跨域规则。
