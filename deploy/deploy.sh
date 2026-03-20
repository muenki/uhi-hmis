#!/bin/bash
# ============================================================
# UHI HMIS — Deployment Script
# Run on your Ubuntu server after cloning the repo
# Usage: chmod +x deploy/deploy.sh && ./deploy/deploy.sh
# ============================================================

set -e  # Exit on any error

RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'; NC='\033[0m'

log()  { echo -e "${GREEN}[$(date '+%H:%M:%S')] ✅ $1${NC}"; }
warn() { echo -e "${YELLOW}[$(date '+%H:%M:%S')] ⚠️  $1${NC}"; }
err()  { echo -e "${RED}[$(date '+%H:%M:%S')] ❌ $1${NC}"; exit 1; }

echo ""
echo "╔═══════════════════════════════════════════════╗"
echo "║     UHI HMIS — Deployment Script             ║"
echo "║     Uganda Heart Institute                    ║"
echo "╚═══════════════════════════════════════════════╝"
echo ""

# ── Check prerequisites ─────────────────────────────────────
command -v node  >/dev/null || err "Node.js is not installed. Install Node 20 LTS first."
command -v npm   >/dev/null || err "npm is not installed."
command -v psql  >/dev/null || err "PostgreSQL client not found. Install PostgreSQL first."
command -v pm2   >/dev/null || { warn "PM2 not found. Installing..."; npm install -g pm2; }
command -v nginx >/dev/null || warn "Nginx not found — skipping static file config."

log "Prerequisites OK"

# ── Backend setup ───────────────────────────────────────────
log "Installing backend dependencies..."
cd backend
npm ci --prefer-offline

if [ ! -f .env ]; then
  warn ".env not found in backend/. Copying .env.example..."
  cp .env.example .env
  warn "⚠️  IMPORTANT: Edit backend/.env with your DB credentials and JWT secrets before continuing!"
  warn "   Run: nano backend/.env"
  warn "   Then re-run this script."
  exit 1
fi

log "Running database migrations..."
node migrations/run.js

log "Starting API with PM2..."
cd ..
pm2 start ecosystem.config.js --env production
pm2 save
log "API started on port 5001"

# ── Frontend build ──────────────────────────────────────────
log "Installing frontend dependencies..."
cd frontend

if [ ! -f .env ]; then
  echo "REACT_APP_API_URL=https://hmis.uhi.go.ug/api" > .env
  warn "Created frontend/.env — update REACT_APP_API_URL if needed."
fi

log "Building frontend..."
npm ci --prefer-offline
npm run build

log "Copying build to /var/www/uhi-hmis..."
sudo mkdir -p /var/www/uhi-hmis
sudo cp -r build/ /var/www/uhi-hmis/frontend/
log "Frontend deployed to /var/www/uhi-hmis/frontend/"

# ── Nginx ───────────────────────────────────────────────────
if command -v nginx >/dev/null; then
  log "Configuring Nginx..."
  sudo cp ../deploy/nginx.conf /etc/nginx/sites-available/uhi-hmis
  sudo ln -sf /etc/nginx/sites-available/uhi-hmis /etc/nginx/sites-enabled/
  sudo nginx -t && sudo systemctl reload nginx
  log "Nginx configured"
fi

# ── Done ─────────────────────────────────────────────────────
echo ""
echo "╔═══════════════════════════════════════════════╗"
echo "║  🎉 Deployment Complete!                      ║"
echo "║                                               ║"
echo "║  API:      http://localhost:5001/health       ║"
echo "║  Frontend: http://YOUR_SERVER_IP              ║"
echo "║                                               ║"
echo "║  Next: sudo certbot --nginx -d your-domain    ║"
echo "╚═══════════════════════════════════════════════╝"
echo ""

pm2 status
