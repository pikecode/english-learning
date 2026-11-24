ARG NODE_IMAGE=node:22-slim
FROM ${NODE_IMAGE} AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
COPY tmp/deploy-npm-cache/_cacache /tmp/npm-cache/_cacache
RUN npm ci --offline --cache /tmp/npm-cache --no-audit --no-fund
COPY tsconfig.json next-env.d.ts next.config.mjs auth-options.mjs ./
COPY src ./src
COPY public ./public
COPY scripts/loaders ./scripts/loaders
RUN DATABASE_URL=postgresql://build:unused@127.0.0.1:5432/build \
    AUTH_PUBLIC_URL=https://english.ompeak.com \
    BETTER_AUTH_SECRET=build-only-placeholder-not-a-runtime-secret \
    npm run build && npm prune --omit=dev --offline --cache /tmp/npm-cache --no-audit --no-fund

FROM ${NODE_IMAGE} AS runtime
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000
COPY --from=build --chown=node:node /app/package.json /app/package-lock.json ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/.next ./.next
COPY --from=build --chown=node:node /app/public ./public
COPY --chown=node:node next.config.mjs auth-options.mjs ./
COPY --chown=node:node scripts/loaders ./scripts/loaders
COPY --chown=node:node scripts/migrate.mjs ./scripts/migrate.mjs
COPY --chown=node:node db/migrations ./db/migrations
USER node
EXPOSE 3000
CMD ["npm", "run", "start", "--", "--hostname", "0.0.0.0", "--port", "3000"]
