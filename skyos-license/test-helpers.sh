#!/bin/sh
# Helper to simulate Day-31 expiry, test activation, or restore Pro locally on router
# Usage: ./test-helpers.sh [expire|activate|restore|status] [WORKER_URL]

DEV_ID="d49cf8e9845e35af52c96671c68efadb4efbad38707642a3faff774f27a91b86"
TOK="/etc/skyos/license.tok"
WORKER="${2:-https://skyos-license-worker.eddiekarpov.workers.dev}"

case "$1" in
  expire)
    EXPIRED_TS=$(( $(date +%s) - 31 * 86400 ))
    echo "${DEV_ID}|trial|${EXPIRED_TS}|${EXPIRED_TS}|test-expired" > "$TOK"
    echo "Simulated Day-31 expiry in $TOK (restart skyosd to enforce)."
    ;;
  activate)
    curl -sS -X POST "${WORKER}/v1/activate" \
      -H "Content-Type: application/json" \
      -d "{\"device_id\":\"${DEV_ID}\",\"license_key\":\"SKYOS-TEST-PRO-2026\"}"
    echo ""
    ;;
  restore)
    NOW=$(date +%s)
    echo "${DEV_ID}|pro|${NOW}|${NOW}|owner-whitelist" > "$TOK"
    echo "Restored owner Pro whitelist in $TOK."
    ;;
  status)
    cat /tmp/skyos_license.json 2>/dev/null || echo "skyosd not running"
    ;;
  *)
    echo "Usage: $0 {expire|activate|restore|status} [WORKER_URL]"
    exit 1
    ;;
esac
