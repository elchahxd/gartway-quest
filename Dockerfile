# syntax=docker/dockerfile:1
# Mehrstufiger Bau: ein Abbild für die API, ein Abbild mit Caddy und der gebauten Oberfläche.
# Beide laufen ohne Root-Rechte und mit schreibgeschütztem Dateisystem (compose.yaml).

ARG NODE_IMAGE=node:26.13.1-trixie-slim
ARG CADDY_IMAGE=caddy:2.11.9-alpine

FROM ${NODE_IMAGE} AS build
ENV CI=true
# Hinter einem Proxy mit eigener Zertifizierungsstelle wird sie als Build-Secret
# "extra_ca" hereingereicht (EXTRA_CA_FILE in compose.yaml). Sie landet nicht im Abbild.
RUN --mount=type=secret,id=extra_ca \
    if [ -s /run/secrets/extra_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/extra_ca; fi \
 && npm install --global pnpm@12.23.0
WORKDIR /src
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
COPY tools/package.json tools/
RUN --mount=type=secret,id=extra_ca \
    if [ -s /run/secrets/extra_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/extra_ca; fi \
 && pnpm install --frozen-lockfile
COPY apps apps
COPY packages packages
COPY content content
COPY tools tools
COPY LICENSES LICENSES
RUN pnpm --filter @gartway-quest/web build && pnpm --filter @gartway-quest/api build \
 && pnpm exec tsx tools/build/precompress.ts apps/web/dist
RUN --mount=type=secret,id=extra_ca \
    if [ -s /run/secrets/extra_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/extra_ca; fi \
 && pnpm --filter @gartway-quest/api deploy --prod --legacy /out/api \
 && mkdir -p /out/lizenzen \
 && pnpm exec tsx tools/licenses/notices.ts /out/api/node_modules /out/lizenzen/dritte.md

FROM ${NODE_IMAGE} AS api
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3100 \
    CONTENT_DIR=/app/content \
    TZ=Europe/Berlin
WORKDIR /app
COPY --from=build /out/api/package.json apps/api/package.json
COPY --from=build /out/api/node_modules apps/api/node_modules
COPY --from=build /src/apps/api/dist apps/api/dist
COPY --from=build /src/apps/api/drizzle apps/api/drizzle
COPY --from=build /src/content content
# Eigene SVG an denselben Pfaden wie im Quellstand, für das Übergabepaket
COPY --from=build /src/apps/web/public/illustrationen apps/web/public/illustrationen
COPY --from=build /src/apps/web/public/icon.svg apps/web/public/icon.svg
COPY --from=build /src/apps/web/src/map/saxony.svg apps/web/src/map/saxony.svg
# Lizenztexte für das Übergabepaket und als Hinweis im Abbild, dazu die Lizenzen der Pakete
COPY --from=build /src/LICENSES LICENSES
COPY --from=build /out/lizenzen lizenzen
USER node
EXPOSE 3100
HEALTHCHECK --interval=10s --timeout=3s --start-period=20s --retries=6 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3100/health/ready').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "apps/api/dist/server.js"]

FROM ${CADDY_IMAGE} AS web
COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /src/apps/web/dist /srv
RUN mkdir -p /data /config && chown -R 1000:1000 /data /config
USER 1000:1000
EXPOSE 80 443
