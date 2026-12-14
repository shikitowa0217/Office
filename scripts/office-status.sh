#!/usr/bin/env bash
# Push one short status line. Nothing here is stored except what the office API accepts.
# Usage: office-status.sh <bot> <state> "<text>" [handoffTo]
set -euo pipefail

if [[ $# -lt 3 || $# -gt 4 ]]; then
  echo 'usage: office-status.sh <bot> <state> "<text>" [handoffTo]' >&2
  exit 2
fi

if [[ -z "${OFFICE_URL:-}" || -z "${OFFICE_PASSWORD:-}" ]]; then
  echo "Set OFFICE_URL and OFFICE_PASSWORD." >&2
  exit 2
fi

json_escape() {
  local s=$1
  s=${s//\\/\\\\}
  s=${s//\"/\\\"}
  s=${s//$'\n'/ }
  s=${s//$'\r'/ }
  s=${s//$'\t'/ }
  printf '%s' "$s"
}

body="{\"bot\":\"$(json_escape "$1")\",\"state\":\"$(json_escape "$2")\",\"text\":\"$(json_escape "$3")\""
if [[ $# -eq 4 ]]; then
  body+=",\"handoffTo\":\"$(json_escape "$4")\""
fi
body+="}"

tmp=$(mktemp)
code=$(curl -sS -o "$tmp" -w "%{http_code}" -X POST "${OFFICE_URL%/}/api/status" \
  -H "Authorization: Bearer ${OFFICE_PASSWORD}" \
  -H "Content-Type: application/json" \
  --data "$body" || true)
cat "$tmp"
printf '\n'
rm -f "$tmp"
if [[ "$code" -lt 200 || "$code" -ge 300 ]]; then
  exit 1
fi
