# syntax=docker/dockerfile:1.7

ARG NODE_VERSION=22
ARG PNPM_VERSION=10

FROM node:${NODE_VERSION}-slim AS base

ENV PNPM_HOME="/pnpm"
ENV PATH="${PNPM_HOME}:${PATH}"
ENV HUSKY=0
ENV SCARF_ANALYTICS=false

WORKDIR /app

RUN apt-get update && \
	apt-get install -y --no-install-recommends openssl ca-certificates && \
	rm -rf /var/lib/apt/lists/*

RUN corepack enable && corepack prepare pnpm@${PNPM_VERSION} --activate


FROM base AS prod-deps

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY packages/ai/package.json packages/ai/package.json
COPY packages/contracts/package.json packages/contracts/package.json
COPY packages/database/package.json packages/database/package.json
COPY packages/domain/package.json packages/domain/package.json
COPY packages/drive/package.json packages/drive/package.json
COPY packages/observability/package.json packages/observability/package.json
COPY packages/security/package.json packages/security/package.json

RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
	pnpm install --prod --frozen-lockfile


FROM base AS build

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY tsconfig.json tsconfig.build.json nest-cli.json ./
COPY apps ./apps
COPY packages ./packages
COPY test ./test
COPY scripts ./scripts
COPY eslint.config.mjs ./

RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
	pnpm install --frozen-lockfile

RUN DATABASE_URL="postgresql://prisma:prisma@localhost:5432/prisma" \
	pnpm --filter @indexa/database db:generate
RUN pnpm build:packages
RUN pnpm nest build api

RUN mkdir -p /runtime/packages && \
	for pkg in packages/*; do \
		mkdir -p "/runtime/$pkg"; \
		cp "$pkg/package.json" "/runtime/$pkg/package.json"; \
		if [ -d "$pkg/dist" ]; then cp -R "$pkg/dist" "/runtime/$pkg/dist"; fi; \
		if [ -f "$pkg/prisma.config.ts" ]; then cp "$pkg/prisma.config.ts" "/runtime/$pkg/prisma.config.ts"; fi; \
	done && \
	if [ -d packages/database/prisma ]; then \
		cp -R packages/database/prisma /runtime/packages/database/prisma; \
	fi && \
	if [ -d packages/database/dist/generated ]; then \
		mkdir -p /runtime/packages/database/dist && \
		cp -R packages/database/dist/generated /runtime/packages/database/dist/generated; \
	fi


FROM node:${NODE_VERSION}-slim AS runtime

ENV NODE_ENV=production
ENV PORT=8080
ENV HUSKY=0
ENV SCARF_ANALYTICS=false

WORKDIR /app

RUN apt-get update && \
	apt-get install -y --no-install-recommends openssl ca-certificates && \
	rm -rf /var/lib/apt/lists/*

COPY --from=prod-deps --chown=node:node /app/node_modules ./node_modules
COPY --from=prod-deps --chown=node:node /app/packages ./packages

COPY --from=build --chown=node:node /app/package.json ./package.json
COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /runtime/packages ./packages

USER node

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
	CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 8080) + '/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "dist/apps/api/apps/api/src/main.js"]