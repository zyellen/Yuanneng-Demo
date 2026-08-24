# API 调用示例

以下命令假设后端运行在 `http://127.0.0.1:8080`。可先设置变量：

```bash
export API_BASE_URL="http://127.0.0.1:8080"
```

## 健康检查

```bash
curl --fail --silent --show-error \
  "$API_BASE_URL/api/health"
```

预期响应：

```json
{"status":"UP"}
```

## 设备列表与详情

```bash
curl --fail --silent --show-error \
  "$API_BASE_URL/api/devices"
```

```bash
curl --fail --silent --show-error \
  "$API_BASE_URL/api/devices/cnc-01"
```

未知设备会返回 404 和统一错误 JSON：

```bash
curl --include \
  "$API_BASE_URL/api/devices/unknown-device"
```

## 遥测历史

读取 CNC 最近 30 条遥测，结果按时间升序：

```bash
curl --fail --silent --show-error \
  "$API_BASE_URL/api/devices/cnc-01/telemetry?limit=30"
```

`limit` 允许 `1..120`。以下请求会返回 400：

```bash
curl --include \
  "$API_BASE_URL/api/devices/cnc-01/telemetry?limit=121"
```

## 报警列表与过滤

全部报警：

```bash
curl --fail --silent --show-error \
  "$API_BASE_URL/api/alarms"
```

按状态过滤：

```bash
curl --fail --silent --show-error \
  "$API_BASE_URL/api/alarms?status=pending"
```

```bash
curl --fail --silent --show-error \
  "$API_BASE_URL/api/alarms?status=acknowledged"
```

```bash
curl --fail --silent --show-error \
  "$API_BASE_URL/api/alarms?status=closed"
```

## 报警闭环

下面使用种子报警 `alarm-assembly-fault`。在全新数据库中它的初始状态是 `pending`；如果本地已经操作过，请删除 `server/data/energy-control.db` 并重启后端恢复种子数据。

状态机顺序必须是：**可选指派 → 确认 → 关闭**。

### 1. 指派待处理报警

```bash
curl --fail --silent --show-error \
  -X POST \
  -H 'Content-Type: application/json' \
  -d '{"assignee":"张工"}' \
  "$API_BASE_URL/api/alarms/alarm-assembly-fault/assign"
```

责任人只允许“张工”或“李工”。已关闭报警不能指派。

### 2. 确认报警

```bash
curl --fail --silent --show-error \
  -X POST \
  "$API_BASE_URL/api/alarms/alarm-assembly-fault/acknowledge"
```

预期状态变为 `acknowledged`。

### 3. 关闭已确认报警

```bash
curl --fail --silent --show-error \
  -X POST \
  "$API_BASE_URL/api/alarms/alarm-assembly-fault/close"
```

预期状态变为 `closed`。再次关闭会返回 400，因为只有 `acknowledged` 报警可以关闭。

## SSE 实时事件

使用 `-N` 关闭 curl 输出缓冲，保持连接：

```bash
curl -N \
  -H 'Accept: text/event-stream' \
  "$API_BASE_URL/api/events"
```

连接后先收到：

```text
event:connected
data:{"status":"connected"}
```

随后可收到模拟采集产生的遥测：

```text
event:telemetry
data:{"deviceId":"cnc-01","timestamp":"2026-08-24T10:00:01+08:00","temperature":61.4,"pressure":0.76,"voltage":376.8,"load":87.0}
```

模拟任务生成报警，或调用 assign、acknowledge、close 后，会收到完整报警对象：

```text
event:alarm
data:{"id":"alarm-...","level":"warning","deviceId":"cnc-01","title":"设备参数波动","description":"模拟采集发现参数接近预警边界。","occurredAt":"2026-08-24T10:00:08+08:00","status":"pending","assignee":null}
```

按 `Ctrl+C` 结束 SSE 连接。
