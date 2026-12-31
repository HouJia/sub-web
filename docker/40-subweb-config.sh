#!/bin/sh
set -eu

escape() {
  printf '%s' "$1" | tr '\n' ' ' | sed 's/\\/\\\\/g; s/"/\\"/g'
}

cat > /usr/share/nginx/html/config.js <<EOF
window.__SUB_WEB_CONFIG__ = {
  VITE_PROJECT: "$(escape "${VITE_PROJECT:-}")",
  VITE_BOT_LINK: "$(escape "${VITE_BOT_LINK:-}")",
  VITE_BACKEND_RELEASE: "$(escape "${VITE_BACKEND_RELEASE:-}")",
  VITE_SUBCONVERTER_REMOTE_CONFIG: "$(escape "${VITE_SUBCONVERTER_REMOTE_CONFIG:-}")",
  VITE_SUBCONVERTER_DOC_ADVANCED: "$(escape "${VITE_SUBCONVERTER_DOC_ADVANCED:-}")",
  VITE_SUBCONVERTER_DEFAULT_BACKEND: "$(escape "${VITE_SUBCONVERTER_DEFAULT_BACKEND:-}")",
  VITE_MYURLS_API: "$(escape "${VITE_MYURLS_API:-}")",
  VITE_CONFIG_UPLOAD_API: "$(escape "${VITE_CONFIG_UPLOAD_API:-}")",
  VITE_USE_STORAGE: "$(escape "${VITE_USE_STORAGE:-}")",
  VITE_CACHE_TTL: "$(escape "${VITE_CACHE_TTL:-}")"
}
EOF

# 仅加载管理员挂载的加密记录，未配置则不呈现恢复入口。
if [ -f /etc/subweb/profile.json ]; then
  record=$(cat /etc/subweb/profile.json)
  printf '%s' "$record" | grep -Eq '^\{"salt":"[A-Za-z0-9+/=]+","iv":"[A-Za-z0-9+/=]+","data":"[A-Za-z0-9+/=]+"\}$' || exit 1
  [ "$(printf '%s' "$record" | wc -l)" -eq 0 ] || exit 1
  printf 'window.__SUB_WEB_CONFIG__.PRIVATE_PROFILE=%s;\n' "$record" >> /usr/share/nginx/html/config.js
fi
if [ -f /etc/subweb/publish.sha256 ]; then
  test -d /var/lib/subweb
  node /opt/store.mjs >/dev/null 2>&1 &
  echo 'window.__SUB_WEB_CONFIG__.PUBLISH=true;' >> /usr/share/nginx/html/config.js
fi
