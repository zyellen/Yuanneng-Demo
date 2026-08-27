#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DATABASE_PREFIX="$ROOT_DIR/server/data/energy-control.db"

if ! command -v lsof >/dev/null 2>&1; then
  echo "错误：未找到 lsof，无法检查 8080 端口占用情况。" >&2
  exit 1
fi

if lsof -nP -iTCP:8080 -sTCP:LISTEN >/dev/null 2>&1; then
  echo "错误：8080 端口已被占用，请先停止后端。" >&2
  exit 1
fi

find "$(dirname "$DATABASE_PREFIX")" -maxdepth 1 -type f -name "$(basename "$DATABASE_PREFIX")*" -delete

echo "演示数据已重置。"
echo "下一步：bash scripts/dev.sh"
