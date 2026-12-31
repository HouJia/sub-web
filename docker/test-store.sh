#!/usr/bin/env bash
set -eu
tmp=$(mktemp -d)
echo 'Bearer test' | tr -d '\n' | sha256sum | cut -d' ' -f1 > "$tmp/publish.sha256"
id=$(docker run -d -p 127.0.0.1::80 -v "$tmp:/etc/subweb:ro" --tmpfs /var/lib/subweb:uid=101,gid=101,mode=0700 "${IMAGE:?}")
trap 'docker rm -f "$id" >/dev/null; unlink "$tmp/publish.sha256"; rmdir "$tmp"' EXIT
base=http://$(docker port "$id" 80/tcp | head -1)/subw/profiles/v1/
key=$(printf 'proxy-groups: []\nrules: []\n' | curl -fsS --retry 6 --retry-delay 1 --retry-all-errors -H 'Authorization: Bearer test' -H 'Content-Type: application/octet-stream' --data-binary @- "$base")
[[ "$key" =~ ^[A-Za-z0-9_-]{43}\.yaml$ ]]
curl -fsS "$base$key" | grep -q '^rules:'
curl -fsS -X DELETE -H 'Authorization: Bearer test' "$base$key"
test "$(curl -s -o /dev/null -w '%{http_code}' "$base$key")" = 404
