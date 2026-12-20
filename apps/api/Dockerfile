# syntax=docker/dockerfile:1.7
# Stage 1: Install workspace deps & compile standalone binary
FROM oven/bun:1.3.14-slim AS build
WORKDIR /app

COPY package.json bun.lock ./
COPY apps/api/package.json ./apps/api/package.json
COPY apps/web/package.json ./apps/web/package.json
RUN --mount=type=cache,id=bun-cache,target=/root/.bun/install/cache \
    bun install --frozen-lockfile --filter @alertbox/api

COPY apps/api ./apps/api
WORKDIR /app/apps/api
RUN mkdir -p dist && \
    bun build --compile --minify-whitespace --minify-syntax --target bun ./src/index.ts --outfile ./dist/server

# Stage 2: Minimal runtime
FROM oven/bun:1.3.14-slim AS release

ENV NODE_ENV=production
ENV HOME=/home/bun
ENV HF_HOME=/home/bun/.cache
ENV TRANSFORMERS_CACHE=/home/bun/.cache

WORKDIR /app
RUN apt-get update && \
    apt-get install -y --no-install-recommends openssl && \
    rm -rf /var/lib/apt/lists/* && \
    mkdir -p /home/bun/.cache /app/.cache /app/public/uploads && chown -R bun:bun /home/bun /app

COPY --from=build --chown=bun:bun /app/apps/api/dist/server ./server
COPY --from=build --chown=bun:bun /app/apps/api/favicon.ico ./favicon.ico
COPY --from=build --chown=bun:bun /app/apps/api/public ./public
COPY --from=kukymbr/goose-docker:3.28.0 /bin/goose /usr/local/bin/goose
COPY --from=build --chown=bun:bun /app/apps/api/migrations ./migrations
COPY --from=build --chown=bun:bun /app/apps/api/package.json ./package.json

USER bun
EXPOSE 3000
ENTRYPOINT ["./server"]
