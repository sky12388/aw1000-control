#!/bin/sh
# Modular Pro-feature gate for rpcd/aw1000, rpcd/aw1000-svc, and CGI handlers.
# Returns 0 if unlocked (pro/trial), 1 if free-tier downgraded.

STATE="/tmp/skyos_license.json"
[ -f "$STATE" ] || exit 0

if grep -q '"unlocked":true' "$STATE"; then
    exit 0
fi

echo '{"error":"pro_required","tier":"free","message":"30-Day Pro Trial expired. Activate a Lifetime License to unlock."}'
exit 1
