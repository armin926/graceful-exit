#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"
if command -v node >/dev/null 2>&1; then
  NODE_BIN="$(command -v node)"
else
  NODE_BIN="$(ls -1d "$HOME"/.nvm/versions/node/*/bin/node 2>/dev/null | sort -V | tail -n 1)"
fi
if [ -z "$NODE_BIN" ]; then
  echo "未找到 Node.js，请先安装 Node 18+"
  exit 1
fi
exec "$NODE_BIN" server.mjs
