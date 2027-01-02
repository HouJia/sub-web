#!/usr/bin/env bash
set -eu
network=$(docker network create --internal "subweb-test-$$")
trap 'docker rm -f "${id:-}" "${mock:-}" >/dev/null 2>&1 || true; docker network rm "$network" >/dev/null' EXIT
mock=$(docker run -d --network "$network" --network-alias subconverter --entrypoint sh "$IMAGE" -c '
  printf "events {} http { server { listen 25500; location = /version.txt { return 200 version; } location = /sub { if (\$arg_target != clash) { return 400; } return 200 converted; } } }" > /tmp/mock.conf
  nginx -c /tmp/mock.conf -g "daemon off;"')
id=$(docker run -d -p 127.0.0.1::80 -e SUBWEB_PROFILES=true "${IMAGE:?}")
docker network connect "$network" "$id"
base=http://$(docker port "$id" 80/tcp | head -1)/subw/
curl -fsS --retry 6 --retry-delay 1 --retry-all-errors "${base}config.js" | grep -q 'PUBLISH=true'
curl -fsS "${base}" | grep -q 'config.js'
curl -fsS "${base}favicon.ico" > /dev/null
docker exec "$id" sh -ec ' test ! -e /opt/store.mjs; test ! -e /opt/profile.mjs; nginx -t'
api=${base%subw/}subapi
curl -fsS "$api/version.txt" | grep -q '^version$'
curl -fsS "$api/sub?target=clash&url=https%3A%2F%2Fexample.org" | grep -q '^converted$'
test "$(curl -sS -o /dev/null -w '%{http_code}' "$api/dashboard")" = 404
