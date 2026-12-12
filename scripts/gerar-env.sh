#!/usr/bin/env bash
# Cria o .env local a partir do .env.example, com segredos aleatórios.
set -euo pipefail
cd "$(dirname "$0")/.."

if [ -f .env ]; then
  echo ".env já existe; nada foi alterado." >&2
  exit 0
fi

segredo() { node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"; }
senha_admin="Adm$(node -e "console.log(require('crypto').randomBytes(9).toString('base64url'))")7"

sed \
  -e "s|^JWT_SECRET=.*|JWT_SECRET=$(segredo)|" \
  -e "s|^DATA_ENCRYPTION_KEY=.*|DATA_ENCRYPTION_KEY=$(segredo)|" \
  -e "s|^ADMIN_PASSWORD=.*|ADMIN_PASSWORD=${senha_admin}|" \
  .env.example > .env
chmod 600 .env

echo ".env criado."
echo "Administrador inicial: $(grep '^ADMIN_EMAIL=' .env | cut -d= -f2) — a senha está em ADMIN_PASSWORD no .env."
