# syntax=docker/dockerfile:1
# Build context: repository root (see docker-compose.yml).

FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/
COPY packages/shared-types/package.json packages/shared-types/
COPY database/package.json database/
COPY content/package.json content/
COPY packages/dice/package.json packages/dice/
COPY packages/combat/package.json packages/combat/
COPY packages/campaigns/package.json packages/campaigns/
COPY apps/server/package.json apps/server/
RUN npm ci

FROM deps AS build
COPY . .
RUN npm run db:generate \
 && NEXT_OUTPUT_STANDALONE=1 NEXT_TELEMETRY_DISABLED=1 npm run build -w @omnitrix/web

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build --chown=node:node /app/apps/web/.next/standalone ./
COPY --from=build --chown=node:node /app/apps/web/.next/static ./apps/web/.next/static
USER node
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
