FROM node:22-alpine AS builder
WORKDIR /app

RUN corepack enable && corepack prepare pnpm@11.25.0 --activate
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .
ARG VITE_MEDIA_CDN_URL=
ARG VITE_TURNSTILE_SITE_KEY=
ARG VITE_ROOM_WS_URL=
ENV VITE_MEDIA_CDN_URL=$VITE_MEDIA_CDN_URL
ENV VITE_TURNSTILE_SITE_KEY=$VITE_TURNSTILE_SITE_KEY
ENV VITE_ROOM_WS_URL=$VITE_ROOM_WS_URL
RUN pnpm build && if [ -n "$VITE_MEDIA_CDN_URL" ]; then rm -rf /app/dist/client/music; fi

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

RUN corepack enable && corepack prepare pnpm@11.25.0 --activate
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.json ./
RUN pnpm install --prod --frozen-lockfile && npm install -g tsx@4.19.2 && pnpm store prune && rm -rf /root/.cache /tmp/*

COPY --from=builder /app/dist/client ./dist/client
COPY --from=builder /app/src/server ./src/server
COPY --from=builder /app/src/shared ./src/shared

EXPOSE 3001
HEALTHCHECK --interval=15s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3001/api/health || exit 1

CMD ["tsx", "src/server/index.ts"]
