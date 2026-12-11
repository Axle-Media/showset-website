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
RUN node -e "const fs=require('fs');const pages=require('./content/pages.json');const origin='https://showset.co.za';const routes=[...new Set(['/','/privacy-policy/','/terms-and-conditions/',...Object.values(pages).map(p=>p.route).filter(r=>r!=='/services/')])].sort();fs.writeFileSync('public/robots.txt','User-agent: *\\nAllow: /\\nSitemap: '+origin+'/sitemap.xml\\n');fs.writeFileSync('public/sitemap.xml','<?xml version=\"1.0\" encoding=\"UTF-8\"?><urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">'+routes.map(r=>'<url><loc>'+origin+r+'</loc></url>').join('')+'</urlset>')"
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
