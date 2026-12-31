#!/usr/bin/env bash
# 在本机构建 sub-web（/subw/ 子路径）并传送到指定 NAS
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
IMAGE="${IMAGE:-subweb:candidate}"
NAS_HOST="${NAS_HOST:?指定 SSH 主机}"
DOCKER_REMOTE="${DOCKER_REMOTE:?指定 Docker 路径}"
[[ "$DOCKER_REMOTE" =~ ^/[a-zA-Z0-9_./-]+$ ]] || exit 2

cd "$ROOT"
if [[ ! -f .env ]]; then
  echo "==> 缺少 .env，请先: cp .env.example .env 并填写 VITE_SUBCONVERTER_DEFAULT_BACKEND"
  exit 1
fi

echo "==> build $IMAGE (linux/amd64)"
docker buildx build --platform linux/amd64 -f Dockerfile -t "$IMAGE" --load .

echo "==> save & load on $NAS_HOST"
docker save "$IMAGE" | ssh -o BatchMode=yes "$NAS_HOST" "$DOCKER_REMOTE load"

echo "候选镜像已传送。验收前保留原服务。"
