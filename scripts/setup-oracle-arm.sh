#!/usr/bin/env bash
set -euo pipefail

# Idempotent setup script for an Ubuntu Oracle Cloud Always Free ARM VM
# (4 OCPU Ampere A1, 24 GB RAM) to host Dreamerize at 10,000+ CCU.
#
# Usage:
#   chmod +x scripts/setup-oracle-arm.sh
#   sudo ./scripts/setup-oracle-arm.sh

if [ "$(id -u)" -ne 0 ]; then
  echo "Run as root: sudo $0"
  exit 1
fi

echo "[1/4] Applying kernel limits for high-concurrency WebSockets..."
cat >/etc/sysctl.d/99-dreamerize.conf <<'EOF'
fs.file-max = 262144
net.core.somaxconn = 16384
net.ipv4.ip_local_port_range = 1024 65535
net.ipv4.tcp_tw_reuse = 1
net.core.rmem_max = 16777216
net.core.wmem_max = 16777216
EOF
sysctl --system >/dev/null

echo "[2/4] Raising open file descriptor limits (ulimit -n 65536)..."
cat >/etc/security/limits.d/99-dreamerize.conf <<'EOF'
* soft nofile 65536
* hard nofile 65536
root soft nofile 65536
root hard nofile 65536
EOF

echo "[3/4] Allowing HTTP/HTTPS (80, 443) and Coolify UI (8000) in ufw if active..."
if command -v ufw >/dev/null 2>&1 && ufw status | grep -q "Status: active"; then
  ufw allow 80/tcp
  ufw allow 443/tcp
  ufw allow 8000/tcp
fi
# Oracle Ubuntu images also have iptables DROP rules; keep port 3002 internal only.
if command -v iptables >/dev/null 2>&1; then
  iptables -C INPUT -p tcp --dport 80 -j ACCEPT 2>/dev/null || iptables -I INPUT 6 -p tcp --dport 80 -j ACCEPT || true
  iptables -C INPUT -p tcp --dport 443 -j ACCEPT 2>/dev/null || iptables -I INPUT 6 -p tcp --dport 443 -j ACCEPT || true
fi

echo "[4/4] Installing Coolify (includes Docker Engine + Compose + auto SSL)..."
if [ -d /data/coolify ]; then
  echo "Coolify already installed at /data/coolify."
else
  curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash
fi

echo "Done. Open http://<VM_PUBLIC_IP>:8000 to connect GitHub and deploy docker-compose.prod.yml."
