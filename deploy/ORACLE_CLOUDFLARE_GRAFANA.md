# Runbook deploy mien phi (10,000 CCU)

Bo stack: **Oracle Cloud Always Free (ARM 4 OCPU / 24 GB RAM) + Coolify + Cloudflare Pages/R2 + Grafana Cloud Free**.

## 1. Cloudflare R2 (tach `public/music/` ~126 MB, 0 USD egress)
```bash
npx wrangler login
npx wrangler r2 bucket create dreamerize-media
# Bat Public Access tren R2 dashboard (r2.dev hoac custom domain)
R2_BUCKET=dreamerize-media pnpm media:sync-r2
```
Them vao `.env.production` (va env tren Cloudflare Pages):
```env
VITE_MEDIA_CDN_URL=https://<your-r2-public-domain>
```

## 2. Oracle Cloud Always Free ARM VM
1. Tao VM Ubuntu 22.04/24.04 ARM (`VM.Standard.A1.Flex`, 4 OCPU, 24 GB RAM).
2. Trong **VCN Security List**, mo ingress TCP `80`, `443` (va tam `8000` khi cai Coolify; **khong** mo `3002` ra internet).
3. SSH vao VM va chay:
```bash
chmod +x scripts/setup-oracle-arm.sh
sudo ./scripts/setup-oracle-arm.sh
```

## 3. CI/CD tu dong qua Coolify + GitHub Actions
- Push len `main` se tu dong chay [.github/workflows/deploy-images.yml](../.github/workflows/deploy-images.yml):
  - Chay `go test -timeout 30s ./...` trong `server-go/`.
  - Build & push image multi-arch (`linux/amd64,linux/arm64`) len GHCR:
    - `ghcr.io/<owner>/dreamerize-roomd:latest`
    - `ghcr.io/<owner>/dreamerize-app:latest`
- Trong giao dien **Coolify** (`http://<VM_PUBLIC_IP>:8000`):
  - Tao project moi -> noi repo GitHub -> chon `docker-compose.prod.yml`.
  - Dien bien moi truong `.env.production` (bao gom `ALLOWED_ORIGINS`, `POSTGRES_PASSWORD`, `VITE_MEDIA_CDN_URL`).
  - Bat **Auto Deploy** tren nhanh `main`.
  - Tro domain tren **Cloudflare DNS** ve `<VM_PUBLIC_IP>`.

## 4. Monitoring & canh bao (Grafana Cloud Free)
Endpoint Prometheus cua `roomd` co san tai `http://roomd:3002/metrics` (chi mang noi bo Docker).

Cai Grafana Alloy (hoac Prometheus agent) cung network Docker de scrape `roomd:3002/metrics` moi `15s` ve Grafana Cloud Free, roi tao 3 alert co ban:
- `dreamerize_roomd_active_clients > 9000` -> can nhac them 1 node `roomd`.
- `dreamerize_roomd_tick_max_ms > 50` (trong 2 phut) -> nguy co tre tick.
- `rate(dreamerize_roomd_dropped_frames_total[2m]) > 5` -> nghen queue gui WebSocket.

Dung **UptimeRobot / Better Stack Free** ping `https://<your-domain>/api/health` moi 5 phut de bao downtime qua Telegram/Discord/email.
