#!/usr/bin/env bash
# ARTEX update script: ① Docker update (pull new image and rebuild) ② Local compile update (rebuild binary)
# Corresponding to install.sh: install is responsible for the first implementation, and update is responsible for upgrading to the new version.
# DB migration does not need to be performed manually - artex will rerun idempotently schema.sql (including ADD COLUMN/CREATE) every time it is started.
# INDEX IF NOT EXISTS), so "restart and migrate". Data (pgdata volumes, ./data, ./skills) is not affected.
set -euo pipefail
cd "$(cd "$(dirname "$0")" && pwd)"

info(){ printf '\033[36m[*]\033[0m %s\n' "$*"; }
ok(){   printf '\033[32m[+]\033[0m %s\n' "$*"; }
warn(){ printf '\033[33m[!]\033[0m %s\n' "$*"; }
die(){  printf '\033[31m[x]\033[0m %s\n' "$*" >&2; exit 1; }
ask(){  local p="$1" d="${2:-}" a; read -rp "$p${d:+ [$d]}: " a; echo "${a:-$d}"; }

# ── Optional: Synchronize the warehouse to the latest code (compose/scripts/local compiled source code are all updated by it)───────
sync_repo(){
  [ -d .git ] && command -v git >/dev/null 2>&1 || { warn "Non-git working copy, skip git pull"; return; }
  [ "$(ask 'Pull the latest code (git pull --ff-only)? (y/n)' y)" = y ] || return
  if ! git pull --ff-only; then
    warn "git pull failed to fast forward (there are local changes or branch forks) - please handle it manually and try again. This time, the current code will be used."
  fi
}

# ── ① Docker update ──────────────────────────────
update_docker(){
  command -v docker >/dev/null 2>&1 && docker compose version >/dev/null 2>&1 \
    || die "Docker / docker compose is not detected, please use ./install.sh to install and deploy first"
  [ -f .env ] || die ".env not found, please run ./install.sh first to complete the first deployment"

  # Optional: Upgrade to the specified version tag (if not filled in, ARTEX_TAG in .env will be used, the default is latest)
  local tag; tag="$(ask 'Target image tag (Enter to use .env / latest)' '')"
  if [ -n "$tag" ]; then
    if grep -q '^ARTEX_TAG=' .env; then
      sed -i.bak "s|^ARTEX_TAG=.*|ARTEX_TAG=${tag}|" .env && rm -f .env.bak
    else
      printf '\nARTEX_TAG=%s\n' "$tag" >> .env
    fi
    ok "ARTEX_TAG set to ${tag}"
  fi

  # Only move artex: postgres is fixed 16-alpine and does not need to be upgraded (pulling it is a waste of bandwidth.
  # And major version changes will also have compatibility risks). artex declares depends_on postgres, so it brings the service name
  # If pg is not started during up, it will be automatically pulled up. If it is already running, it will be retained as it is and will not be rebuilt.
  info "Pull new image (artex only)…"
  docker compose pull artex
  info "Rebuild and start (automatically migrate schema when artex restarts)…"
  docker compose up -d artex
  ok "Update completed → http://localhost:8787"
  info "View the logs: docker compose logs -f artex"
  info "Clean old images (optional): docker image prune -f"
}

# ── ② Local compilation update ─────────────────────────────
update_local(){
  command -v go >/dev/null 2>&1 || die "Go not detected (>=1.26): https://go.dev/dl/"
  [ -f config.json ] || warn "config.json not found - if deploying for the first time, please use ./install.sh instead"
  ok "Go: $(go version)"

  if command -v npm >/dev/null 2>&1; then
    info "Rebuild front-end static products..."
    ( cd web && npm ci && npm run build:static )
    rm -rf server/webui/dist && cp -r web/out server/webui/dist
    info "Recompile the embedded single binary..."
    CGO_ENABLED=0 go build -tags embedui -trimpath -o artex ./cmd/artex
  else
    warn "npm not detected: Compile the backend without embedding the front end (the front end needs to be run separately npm run dev)"
    CGO_ENABLED=0 go build -o artex ./cmd/artex
  fi
  ok "Compilation completed → ./artex"
  warn "Please restart the running artex process to take effect (the schema will be automatically migrated when restarting)"
}

echo "=============================="
echo "  ARTEX updates"
echo "  1) Docker update (pull new image and rebuild)"
echo "  2) Local update (go recompile)"
echo "=============================="
case "$(ask 'select' 1)" in
  1) sync_repo; update_docker ;;
  2) sync_repo; update_local ;;
  *) die "Invalid selection" ;;
esac
