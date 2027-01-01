#!/usr/bin/env bash
# Run ONCE on the ArixByte VPS after activation (IP + root SSH ready).
# Usage: sudo bash server/deploy/install.sh
# Does NOT create accounts, pay anything, or publish anything.
set -euo pipefail
APP=/opt/taj-ai-assistant
SRC="$(cd "$(dirname "$0")/../.." && pwd)"

apt-get update
apt-get install -y nodejs ffmpeg python3-pillow caddy git curl
node --version   # need >= 18; if older, install Node 20 from nodesource

id tajbot >/dev/null 2>&1 || useradd --system --home "$APP" --shell /usr/sbin/nologin tajbot
mkdir -p "$APP"
cp -r "$SRC"/. "$APP"/
mkdir -p "$APP/server/data/youtube/inbox"
# Free tools (screenshot list): Obsidian vault = plain Markdown folder.
mkdir -p "$APP/server/data/obsidian-vault"
# Optional self-host tools — owner explicit-a on panna mattum install:
#   sudo INSTALL_N8N=1 INSTALL_OPENCODE=1 INSTALL_CLINE=1 bash server/deploy/install.sh
# Open Design heavy (Node 24 + pnpm, github.com/nexu-io/open-design) —
# auto-install illa; thevai-na manual-a panni OPEN_DESIGN_URL set pannunga.
if [ "${INSTALL_N8N:-0}" = "1" ]; then
  npm install -g n8n
  mkdir -p "$APP/server/data/n8n"
  echo "n8n installed. Run (localhost mattum): N8N_HOST=127.0.0.1 n8n start"
  echo "Apram .env-la N8N_URL=http://127.0.0.1:5678 set pannunga. Veliya open panna Caddy + login venum."
fi
if [ "${INSTALL_OPENCODE:-0}" = "1" ]; then
  npm install -g opencode-ai || echo "opencode install fail — manual: https://opencode.ai"
fi
if [ "${INSTALL_CLINE:-0}" = "1" ]; then
  npm install -g cline || echo "cline install fail — manual: https://github.com/cline/cline"
fi
[ -f "$APP/server/.env" ] || cp "$APP/server/.env.example" "$APP/server/.env"
chmod 600 "$APP/server/.env"
chown -R tajbot:tajbot "$APP"

cp "$APP/server/deploy/taj-bot.service" /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now taj-bot
sleep 2
curl -fsS http://127.0.0.1:8787/health && echo
echo "OK: taj-bot running. Next: fill $APP/server/.env with keys (owner, on server),"
echo "then: systemctl restart taj-bot && node $APP/server/cli.js status"
echo "Logs: journalctl -u taj-bot -f"
