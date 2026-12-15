#!/usr/bin/env bash
# Runs inside the devcontainer only. Never run this on the host.
set -euo pipefail

# Named volume is root-owned on first create.
sudo chown -R node:node /home/node/.cloudflared

# Nested Docker (local Supabase) needs the nft iptables backend; the legacy one fails on hosts without iptable_nat.
sudo update-alternatives --set iptables /usr/sbin/iptables-nft
sudo update-alternatives --set ip6tables /usr/sbin/ip6tables-nft

# cloudflared: public URL for the dev server (no host port forwarding).
ARCH=$(dpkg --print-architecture)
curl -fsSL -o /tmp/cloudflared "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-${ARCH}"
sudo install -m 0755 /tmp/cloudflared /usr/local/bin/cloudflared

# uv + agent tooling. CPU-only torch and no cache keep each tool ~1-1.5G.
curl -LsSf https://astral.sh/uv/install.sh | sh
export PATH="$HOME/.local/bin:$PATH"
export UV_NO_CACHE=1 UV_TORCH_BACKEND=cpu
uv tool install --force --python 3.13 'graphifyy[mcp]'
uv tool install --force --python 3.13 'cocoindex-code[full]'
uv tool install --force --python 3.13 'headroom-ai[all]'
graphify install --project
ccc init

# Workspace dependencies.
pnpm install

# Start the tunnel only once the one-time setup is done.
if [ -f "$HOME/.cloudflared/config.yml" ]; then
  (nohup cloudflared tunnel run abs-family > /tmp/cf-tunnel.log 2>&1 &)
else
  echo "cloudflared: no ~/.cloudflared/config.yml yet. See README 'Public URL'."
fi
