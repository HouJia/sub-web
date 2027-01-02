#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export VITE_BUILD_SHA=${VITE_BUILD_SHA:-$(git rev-parse HEAD)}
export IMAGE=${IMAGE:-subweb:preflight-$(git rev-parse --short HEAD)}
yarn lint
node --test tests/*.mjs
yarn build
yarn test:e2e
docker build --build-arg VITE_BUILD_SHA --platform linux/amd64 -t "$IMAGE" .
docker run --rm "$IMAGE" nginx -t
bash docker/test-store.sh
echo "NAS preflight passed: $VITE_BUILD_SHA"
