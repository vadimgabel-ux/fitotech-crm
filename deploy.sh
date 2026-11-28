#!/bin/bash
set -e

SERVER="root@204.168.172.98"
SSH="ssh -i ~/.ssh/fitotech_key"
PROJECT="/opt/fitotech-crm"

echo "==> Syncing files..."
rsync -avz \
  --exclude 'node_modules' \
  --exclude '.next' \
  --exclude '.claude' \
  --exclude '.env' \
  --exclude '.env.local' \
  --exclude '.git' \
  --exclude 'docker-compose.dev.yml' \
  --exclude 'prisma/.hub-import' \
  --exclude 'docs' \
  -e "$SSH" \
  "$(dirname "$0")/" $SERVER:$PROJECT/

echo "==> Building and restarting CRM..."
$SSH $SERVER "cd $PROJECT && docker compose up -d --build"

echo "==> Done! CRM deployed."
