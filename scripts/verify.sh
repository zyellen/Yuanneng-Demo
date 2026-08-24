#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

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

configure_java_21
require_command java
require_command mvn
require_command pnpm

if [[ "$(uname -s)" == "Darwin" ]]; then
  (
    cd "$ROOT_DIR/server"
    mvn -B -DskipTests package
  )
  MOCKITO_AGENT="$(find "${HOME}/.m2/repository/org/mockito/mockito-core" -name 'mockito-core-*.jar' -type f 2>/dev/null | sort -V | tail -n 1 || true)"
  if [[ -n "$MOCKITO_AGENT" ]]; then
    export JAVA_TOOL_OPTIONS="${JAVA_TOOL_OPTIONS:+$JAVA_TOOL_OPTIONS }-javaagent:$MOCKITO_AGENT"
  fi
fi

echo "==> Backend: test and package"
(
  cd "$ROOT_DIR/server"
  mvn -B test package
)

echo "==> Frontend: frozen install"
cd "$ROOT_DIR"
pnpm install --frozen-lockfile

echo "==> Frontend: test"
pnpm test

echo "==> Frontend: typecheck"
pnpm typecheck

echo "==> Frontend: build"
pnpm build

echo "==> Verification passed"
