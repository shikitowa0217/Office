#!/usr/bin/env bash
# Push the weekly usage counter.
# Usage: office-usage.sh <percentLeft> <resetsAtISO>
set -euo pipefail

if [[ $# -ne 2 ]]; then
  echo "usage: office-usage.sh <percentLeft> <resetsAtISO>" >&2
  exit 2
fi

if [[ -z "${OFFICE_URL:-}" || -z "${OFFICE_PASSWORD:-}" ]]; then
  echo "Set OFFICE_URL and OFFICE_PASSWORD." >&2
  exit 2
fi

if ! [[ "$1" =~ ^([0-9]+([.][0-9]+)?|[.][0-9]+)$ ]]; then
  echo "percentLeft must be a number from 0 to 100." >&2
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

body="{\"percentLeft\":$1,\"resetsAt\":\"$(json_escape "$2")\"}"
tmp=$(mktemp)
code=$(curl -sS -o "$tmp" -w "%{http_code}" -X POST "${OFFICE_URL%/}/api/usage" \
  -H "Authorization: Bearer ${OFFICE_PASSWORD}" \
  -H "Content-Type: application/json" \
  --data "$body" || true)
cat "$tmp"
printf '\n'
rm -f "$tmp"
if [[ "$code" -lt 200 || "$code" -ge 300 ]]; then
  exit 1
fi
