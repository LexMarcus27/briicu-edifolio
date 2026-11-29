#!/usr/bin/env bash
# Copiar a ~/deploy-edifolio.sh (usuario lex). Pide la contraseña de sudo para reiniciar.
set -euo pipefail
cd /var/www/edifolio
git pull --ff-only
npm ci --omit=dev --no-fund --no-audit
npm run -s db:migrar
sudo systemctl restart edifolio
curl -fsS --retry 10 --retry-delay 1 --retry-connrefused http://127.0.0.1:3000/api/salud > /dev/null
echo "✔ edifolio actualizado: $(git log -1 --format='%h %s')"
