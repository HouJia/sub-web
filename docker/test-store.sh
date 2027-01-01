#!/usr/bin/env bash
set -eu
id=$(docker run -d -p 127.0.0.1::80 -e SUBWEB_PROFILES=true "${IMAGE:?}")
trap 'docker rm -f "$id" >/dev/null' EXIT
base=http://$(docker port "$id" 80/tcp | head -1)/subw/
curl -fsS --retry 6 --retry-delay 1 --retry-all-errors "${base}config.js" | grep -q 'PUBLISH=true'
curl -fsS "${base}" | grep -q 'config.js'
docker exec "$id" sh -ec 'grep -q subconverter:25500 /etc/nginx/conf.d/default.conf; test ! -e /opt/store.mjs; test ! -e /opt/profile.mjs; nginx -t'
