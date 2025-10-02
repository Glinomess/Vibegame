#!/usr/bin/env bash
set -euo pipefail

TIMEOUT_SECONDS=${PRELIGHT_TIMEOUT_SECONDS:-180}
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SERVER_DIR="$ROOT_DIR/server"
ENV_EXAMPLE="$SERVER_DIR/.env.example"
ENV_FILE="$SERVER_DIR/.env"

info() {
  printf '\n== %s ==\n' "$1"
}

run_cmd() {
  local cmd=("$@")
  printf '%s\n' "${cmd[*]}"
  "${cmd[@]}"
}

wait_port() {
  local port="$1"
  local name="$2"
  local deadline=$((SECONDS + TIMEOUT_SECONDS))
  while (( SECONDS < deadline )); do
    if nc -z 127.0.0.1 "$port" >/dev/null 2>&1; then
      printf '%s РґРѕСЃС‚СѓРїРµРЅ РЅР° РїРѕСЂС‚Сѓ %s\n' "$name" "$port"
      return 0
    fi
    sleep 2
  done
  printf '%s РЅРµ РѕС‚РєР»РёРєРЅСѓР»СЃСЏ РЅР° РїРѕСЂС‚Сѓ %s Р·Р° %s СЃРµРєСѓРЅРґ\n' "$name" "$port" "$TIMEOUT_SECONDS" >&2
  return 1
}

ensure_port_free() {
  local port="$1"
  local name="$2"

  if command -v lsof >/dev/null 2>&1; then
    if lsof -i ":$port" >/dev/null 2>&1; then
      printf '%s: РїРѕСЂС‚ %s СѓР¶Рµ Р·Р°РЅСЏС‚\n' "$name" "$port" >&2
      return 1
    fi
  elif command -v ss >/dev/null 2>&1; then
    if ss -ltn | awk '{print $4}' | grep -q ":$port\\b"; then
      printf '%s: РїРѕСЂС‚ %s СѓР¶Рµ Р·Р°РЅСЏС‚\n' "$name" "$port" >&2
      return 1
    fi
  elif command -v netstat >/dev/null 2>&1; then
    if netstat -ltn | awk '{print $4}' | grep -q ":$port\\b"; then
      printf '%s: РїРѕСЂС‚ %s СѓР¶Рµ Р·Р°РЅСЏС‚\n' "$name" "$port" >&2
      return 1
    fi
  fi

  printf '%s: РїРѕСЂС‚ %s СЃРІРѕР±РѕРґРµРЅ\n' "$name" "$port"
  return 0
}

info "РџРѕРґРіРѕС‚РѕРІРєР° .env"
if [[ ! -f "$ENV_FILE" ]]; then
  if [[ ! -f "$ENV_EXAMPLE" ]]; then
    echo ".env.example РЅРµ РЅР°Р№РґРµРЅ" >&2
    exit 1
  fi
  cp "$ENV_EXAMPLE" "$ENV_FILE"
  echo "РЎРѕР·РґР°РЅ server/.env РёР· .env.example"
else
  echo "server/.env СѓР¶Рµ СЃСѓС‰РµСЃС‚РІСѓРµС‚, РїСЂРѕРїСѓСЃРєР°РµРј"
fi

info "Р—Р°РїСѓСЃРє РёРЅС„СЂР°СЃС‚СЂСѓРєС‚СѓСЂС‹ (Postgres, Redis)"
if command -v docker-compose >/dev/null 2>&1; then
  run_cmd docker-compose -f "$ROOT_DIR/docker-compose.yml" up -d postgres redis
elif command -v docker >/dev/null 2>&1; then
  run_cmd docker compose -f "$ROOT_DIR/docker-compose.yml" up -d postgres redis
else
  echo "Docker Compose РЅРµ РЅР°Р№РґРµРЅ" >&2
  exit 1
fi

info "РћР¶РёРґР°РЅРёРµ РіРѕС‚РѕРІРЅРѕСЃС‚Рё Postgres Рё Redis"
wait_port 5432 "PostgreSQL"
wait_port 6379 "Redis"

info "РџСЂРёРјРµРЅРµРЅРёРµ РјРёРіСЂР°С†РёР№ Prisma"
run_cmd pnpm --dir "$SERVER_DIR" exec prisma migrate deploy

info "Р—Р°РїСѓСЃРє СЃРёРґРµСЂР° Prisma"
run_cmd pnpm --dir "$SERVER_DIR" exec tsx prisma/seed.ts

info "РџСЂРѕРІРµСЂРєР° РїРѕСЂС‚Р° backend"
if nc -z 127.0.0.1 8787 >/dev/null 2>&1; then
  echo "Backend СѓР¶Рµ СЃР»СѓС€Р°РµС‚ РїРѕСЂС‚ 8787"
else
  ensure_port_free 8787 "Backend" || true
  echo "Backend РµС‰С‘ РЅРµ Р·Р°РїСѓС‰РµРЅ вЂ” РїРѕСЃР»Рµ preflight РІС‹РїРѕР»РЅРёС‚Рµ 'pnpm dev'."
fi

echo "\nPreflight Р·Р°РІРµСЂС€С‘РЅ СѓСЃРїРµС€РЅРѕ."
