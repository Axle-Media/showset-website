FROM node:22-bookworm-slim AS build
ARG RAILWAY_GIT_COMMIT_SHA
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
ENV NEXT_PUBLIC_SHOWSET_CONTACT_ENDPOINT=/api/contact.php
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN node scripts/generate-responsive-media.mjs
RUN npm run check && npm run lint:source && npm run check:seo
# Public website only: do not ship the unfinished local editor.
RUN rm -rf app/studio app/studio-preview public/local-studio-backup.html
RUN node scripts/generate-public-discovery.mjs
RUN npm run build
FROM node:22-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node
EXPOSE 3000
CMD ["node", "server.js"]
