---
name: dreamerize-docker-and-assets
description: Docker build hygiene, CDN media stripping, local Docker disk cleanup, and safe static asset pruning for Dreamerize. Use when editing Dockerfile or .dockerignore, optimizing image size, configuring VITE_MEDIA_CDN_URL builds, reclaiming Docker disk space, or deleting unreferenced files under public/.
---

Rules and workflows for keeping Dreamerize container images lean, local Docker storage clean, and `public/` free of orphaned assets.

## Multi-Stage Dockerfile Rules

Authoritative files: `Dockerfile`, `.dockerignore`, `src/server/app.ts`, `tsconfig.server.json`.

1. **Copy `dist/client` only into `runner` (omit `public/`).**
   `vite build` copies `public/` into `dist/client/`, and `src/server/app.ts` serves `dist/client/` directly with tuned `Cache-Control` headers (`no-cache` for `.html`, `immutable` for `/assets/`). Copying `public/` into `runner` duplicates every static asset in the final image.

2. **Strip `dist/client/music` inside the `builder` stage when using a CDN.**
   Keep the build and conditional strip in a single `RUN` layer:
   ```dockerfile
   RUN pnpm build && if [ -n "$VITE_MEDIA_CDN_URL" ]; then rm -rf /app/dist/client/music; fi
   ```
   Removing `dist/client/music` in the same `RUN` instruction prevents the ~1.1 GB audio directory from ever entering a `runner` layer when media is served from `VITE_MEDIA_CDN_URL`.

3. **Keep `runner` production-only and execute with `tsx`.**
   - Install only production dependencies: `pnpm install --prod --frozen-lockfile`.
   - Install `tsx` globally (`npm install -g tsx@4.19.2`) and start with `CMD ["tsx", "src/server/index.ts"]`. `tsconfig.server.json` uses `"module": "ESNext"` with `"moduleResolution": "node"`, emitting extensionless ESM imports that plain `node` rejects under `"type": "module"`.
   - Prune package caches in the same `RUN` layer: `pnpm store prune && rm -rf /root/.cache /tmp/*`.

4. **Keep `.dockerignore` tight.**
   Exclude non-runtime trees (`.git`, `.agents`, `node_modules`, `dist`, `tests`, `data`, `exports`, `promo`, `uploads`, `coverage`, `server-go`, and `.env*` except example templates) so build contexts stay fast and secret-free.

## Local Docker Disk Cleanup

After building or iterating on images locally, reclaim dangling images and build cache:

```bash
docker image prune -f && docker builder prune -f
docker system df
```

Done criterion: `docker system df` shows zero or minimal reclaimable space in `Images` and `Build Cache`.

## Safe Unreferenced Asset Cleanup (`public/`)

Follow this sequence before removing candidate static files or intermediate QC sheets (for example, unreferenced sprite sheets under `public/assets/dongho-sheets/`):

1. **Scan all references** across `src/`, `tests/`, and `scripts/` for both the directory path and individual filenames:
   ```bash
   rg "<dir-or-filename>" src/ tests/ scripts/
   ```
2. **Confirm zero live hits** in runtime code, catalogs, manifests, and tests.
3. **Delete only confirmed unreferenced files.**
4. **Verify no regressions**:
   ```bash
   pnpm lint && pnpm vitest run tests/unit/dongHoAssetIntegrity.test.ts
   ```
   Run the full suite (`pnpm test`) when removing assets outside Dong Ho sprites.

## Verification Checklist

- `Dockerfile` copies `dist/client` (never `public/`), strips `dist/client/music` in the `builder` `RUN` step when `VITE_MEDIA_CDN_URL` is set, installs `--prod --frozen-lockfile`, runs via `tsx`, and prunes pnpm/tmp caches in the same layer.
- Local Docker cleanup checked via `docker system df` after image builds.
- Deleted `public/` assets verified to have zero references via `rg` and passing `pnpm lint` plus unit tests.
