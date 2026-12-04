# Multi-stage production Dockerfile for @hooklab/api (build context: monorepo root)
FROM node:20-alpine AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate

# Stage 1: Prune monorepo to @hooklab/api and its workspace dependencies
FROM base AS pruner
WORKDIR /app
RUN pnpm add -g turbo@^2.3.3
COPY . .
RUN turbo prune @hooklab/api --docker

# Stage 2: Install dependencies, build @hooklab/shared & @hooklab/api, and isolate prod deps
FROM base AS builder
WORKDIR /app
COPY --from=pruner /app/out/json/ .
COPY --from=pruner /app/out/pnpm-lock.yaml ./pnpm-lock.yaml
RUN pnpm install --frozen-lockfile

COPY --from=pruner /app/out/full/ .
RUN pnpm --filter @hooklab/api... build
RUN pnpm --filter @hooklab/api --prod deploy /app/deployed

# Stage 3: Minimal production runtime
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3001

COPY --from=builder --chown=node:node /app/deployed/package.json ./package.json
COPY --from=builder --chown=node:node /app/deployed/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/apps/api/dist ./dist
COPY --from=builder --chown=node:node /app/apps/api/src/db/migrations ./dist/db/migrations

USER node
EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3001) + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "dist/main.js"]
