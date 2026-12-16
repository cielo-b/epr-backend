# EPR API. Build: docker build -t epr-api .
# Install scripts are disabled: no dependency needs one (bcryptjs, pdfkit and exceljs are plain JS),
# and running them is how compromised packages spread.

FROM node:20-alpine AS build
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@9.15.9 --activate
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile --ignore-scripts
COPY tsconfig.json nest-cli.json ./
COPY src ./src
RUN pnpm build && pnpm prune --prod --ignore-scripts

FROM node:20-alpine
# Uploaded files all live under DATA_DIR: keep that one folder across deploys and in backups.
ENV NODE_ENV=production PORT=4000 DATA_DIR=/app/data
WORKDIR /app
RUN apk add --no-cache tini \
 && mkdir -p data/storage data/uploads data/private-uploads public \
 && chown -R node:node data
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --chown=node:node package.json ./
COPY --chown=node:node public ./public
USER node
EXPOSE 4000
VOLUME ["/app/data"]
HEALTHCHECK --interval=10s --timeout=5s --start-period=90s --retries=3 CMD wget -qO- http://127.0.0.1:4000/api/health >/dev/null || exit 1
ENTRYPOINT ["/sbin/tini", "--"]
# Pending migrations run at start-up (DB_MIGRATE_ON_START, default on).
CMD ["node", "dist/main.js"]
