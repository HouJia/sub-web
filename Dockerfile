# ---- Dependencies ----
FROM --platform=$BUILDPLATFORM node:24-alpine AS build
WORKDIR /app
COPY . .
RUN yarn install --frozen-lockfile
ARG BASE_PATH=/subw/
RUN yarn build --base=${BASE_PATH}

FROM node:24-alpine AS runtime
FROM nginx:stable-alpine
COPY --from=runtime /usr/local/bin/node /usr/local/bin/node
COPY --from=runtime /usr/lib/libstdc++.so.6* /usr/lib/
COPY --from=runtime /usr/lib/libgcc_s.so.1 /usr/lib/
COPY docker/store.mjs /opt/store.mjs
RUN node --version
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.subw.conf /etc/nginx/conf.d/default.conf
COPY --chmod=755 docker/40-subweb-config.sh /docker-entrypoint.d/40-subweb-config.sh
EXPOSE 80
CMD [ "nginx", "-g", "daemon off;" ]
