#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKEND_PID=""
FRONTEND_PID=""

configure_java_21() {
  if [[ -n "${JAVA_HOME:-}" && -x "$JAVA_HOME/bin/java" ]]; then
    local current_major
    current_major="$($JAVA_HOME/bin/java -version 2>&1 | awk -F '"' '/version/ { split($2, parts, "."); print parts[1]; exit }')"
    if [[ "$current_major" == "21" ]]; then
      export PATH="$JAVA_HOME/bin:$PATH"
      return
    fi
  fi

  if [[ "$(uname -s)" == "Darwin" ]]; then
    local homebrew_java_home="/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home"
    local intel_java_home="/usr/local/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home"

    if [[ -x "$homebrew_java_home/bin/java" ]]; then
      export JAVA_HOME="$homebrew_java_home"
    elif [[ -x "$intel_java_home/bin/java" ]]; then
      export JAVA_HOME="$intel_java_home"
    elif [[ -x /usr/libexec/java_home ]]; then
      JAVA_HOME="$(/usr/libexec/java_home -v 21 2>/dev/null || true)"
      export JAVA_HOME
    fi
  fi

  if [[ -z "${JAVA_HOME:-}" || ! -x "$JAVA_HOME/bin/java" ]]; then
    echo "错误：未找到 Java 21。请先安装并设置 JAVA_HOME。" >&2
    exit 1
  fi

  local detected_major
  detected_major="$($JAVA_HOME/bin/java -version 2>&1 | awk -F '"' '/version/ { split($2, parts, "."); print parts[1]; exit }')"
  if [[ "$detected_major" != "21" ]]; then
    echo "错误：需要 Java 21，当前 JAVA_HOME 指向 Java ${detected_major:-unknown}。" >&2
    exit 1
  fi

  export PATH="$JAVA_HOME/bin:$PATH"
}

require_command() {
  if ! command -v "$1" >/dev/null 2>&1; then
    echo "错误：未找到 $1，请先安装后重试。" >&2
    exit 1
  fi
}

cleanup() {
  trap - EXIT INT TERM
  for pid in "$FRONTEND_PID" "$BACKEND_PID"; do
    if [[ -n "$pid" ]] && kill -0 "$pid" 2>/dev/null; then
      kill "$pid" 2>/dev/null || true
    fi
  done
  wait "$FRONTEND_PID" "$BACKEND_PID" 2>/dev/null || true
}

trap cleanup EXIT INT TERM

configure_java_21
require_command java
require_command mvn
require_command pnpm

if [[ ! -d "$ROOT_DIR/node_modules" ]]; then
  echo "错误：前端依赖未安装，请先在仓库根目录执行 pnpm install --frozen-lockfile。" >&2
  exit 1
fi

echo "Java: $(java -version 2>&1 | head -n 1)"
echo "Maven: $(mvn -version | head -n 1)"
echo "pnpm: $(pnpm --version)"

echo "启动后端：http://127.0.0.1:8080"
(
  cd "$ROOT_DIR/server"
  exec mvn spring-boot:run
) &
BACKEND_PID=$!

echo "启动前端：http://127.0.0.1:4173"
(
  cd "$ROOT_DIR"
  exec pnpm dev
) &
FRONTEND_PID=$!

echo "按 Ctrl+C 停止前后端。"

while kill -0 "$BACKEND_PID" 2>/dev/null && kill -0 "$FRONTEND_PID" 2>/dev/null; do
  sleep 1
done

echo "检测到子进程退出，正在清理其余进程。" >&2
exit 1
