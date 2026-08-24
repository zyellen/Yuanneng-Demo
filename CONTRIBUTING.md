# Contributing

感谢参与改进。该仓库定位为可复现的锂电设备集中管控全栈 POC，请保持改动聚焦、可验证，并准确说明 mock 与真实工业接入的边界。

## 环境

- Java 21、Maven 3.9+
- Node.js 22、pnpm 9.15.0

```bash
corepack enable
corepack prepare pnpm@9.15.0 --activate
bash scripts/verify.sh
```

## 分支与提交

- 从 `main` 创建短生命周期分支，例如 `feat/alarm-search`、`fix/sse-cleanup`、`docs/api-examples`。
- 提交信息遵循 Conventional Commits，例如 `feat: add alarm search`、`fix: close stale event source`、`docs: clarify mqtt boundary`。
- Pull Request 应说明动机、主要改动、验证命令；涉及 UI 时建议附截图或录屏。

## 验证

提交前从仓库根目录执行：

```bash
bash scripts/verify.sh
```

该命令运行后端 test/package，以及前端 frozen install/test/typecheck/build。

## 代码风格

- 延续现有 Vue Composition API、TypeScript 与 Java 分层风格，避免无关重构。
- API 规则放在服务端校验，前端交互限制不能替代后端领域约束。
- 新增依赖前说明必要性；不要提交 `node_modules`、`dist`、`server/target`、数据库或真实 `.env`。
- 文档命令应可从仓库当前结构直接复制执行，已实现和规划中的能力必须明确区分。

## Mock 与真实边界

当前遥测和报警由后端定时任务模拟生成。任何真实 MQTT、PLC、OPC UA、小程序、RBAC、审计或历史回放相关改动，都应在代码和文档中明确标注完成范围、外部依赖和验证方式，不得只替换文案后声称已接入。
