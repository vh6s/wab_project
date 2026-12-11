#!/bin/sh
set -eu

KCADM="/opt/keycloak/bin/kcadm.sh"
SERVER_URL="${KEYCLOAK_INTERNAL_URL:-http://keycloak:8080}"
REALM="${KEYCLOAK_REALM:-boardgames}"
ADMIN_USER="${KEYCLOAK_ADMIN:-admin}"
ADMIN_PASSWORD="${KEYCLOAK_ADMIN_PASSWORD:-admin}"
FLOW_ALIAS="google-first-login"

echo "[keycloak-init] Waiting for Keycloak at ${SERVER_URL}..."
ATTEMPTS=0
MAX_ATTEMPTS=60
until "$KCADM" config credentials \
  --server "$SERVER_URL" \
  --realm master \
  --user "$ADMIN_USER" \
  --password "$ADMIN_PASSWORD" >/dev/null 2>&1 \
  && "$KCADM" get "realms/${REALM}" >/dev/null 2>&1; do
  ATTEMPTS=$((ATTEMPTS + 1))
  if [ "$ATTEMPTS" -ge "$MAX_ATTEMPTS" ]; then
    echo "[keycloak-init] ERROR: Keycloak or realm '${REALM}' did not become ready in time." >&2
    exit 1
  fi
  sleep 2
done

echo "[keycloak-init] Keycloak is ready. Ensuring '${FLOW_ALIAS}' first-login flow exists..."
if ! "$KCADM" get authentication/flows -r "$REALM" --fields alias --format csv --noquotes | grep -qx "$FLOW_ALIAS"; then
  "$KCADM" create authentication/flows -r "$REALM" \
    -s alias="$FLOW_ALIAS" \
    -s description="Instant first login via Google without profile review screen" \
    -s providerId=basic-flow \
    -s topLevel=true \
    -s builtIn=false

  "$KCADM" create "authentication/flows/${FLOW_ALIAS}/executions/execution" -r "$REALM" \
    -s provider=idp-create-user-if-unique

  "$KCADM" create "authentication/flows/${FLOW_ALIAS}/executions/execution" -r "$REALM" \
    -s provider=idp-auto-link

  EXEC_IDS=$("$KCADM" get "authentication/flows/${FLOW_ALIAS}/executions" -r "$REALM" --fields id --format csv --noquotes)
  for EXEC_ID in $EXEC_IDS; do
    CLEAN_ID=$(printf '%s' "$EXEC_ID" | tr -d '\r')
    if [ -n "$CLEAN_ID" ]; then
      "$KCADM" update "authentication/flows/${FLOW_ALIAS}/executions" -r "$REALM" \
        -b "{\"id\":\"${CLEAN_ID}\",\"requirement\":\"ALTERNATIVE\"}"
    fi
  done
  echo "[keycloak-init] Created '${FLOW_ALIAS}' authentication flow."
else
  echo "[keycloak-init] '${FLOW_ALIAS}' authentication flow already exists."
fi

if [ -n "${GOOGLE_CLIENT_ID:-}" ] && [ -n "${GOOGLE_CLIENT_SECRET:-}" ]; then
  ENABLED="true"
  CLIENT_ID="$GOOGLE_CLIENT_ID"
  CLIENT_SECRET="$GOOGLE_CLIENT_SECRET"
  echo "[keycloak-init] Enabling Google Identity Provider with configured OAuth credentials."
else
  ENABLED="false"
  CLIENT_ID="not-configured"
  CLIENT_SECRET="not-configured"
  echo "[keycloak-init] GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET not set. Google IdP will stay disabled until configured in .env."
fi

if "$KCADM" get identity-provider/instances/google -r "$REALM" >/dev/null 2>&1; then
  "$KCADM" update identity-provider/instances/google -r "$REALM" \
    -s alias=google \
    -s displayName=Google \
    -s providerId=google \
    -s enabled="$ENABLED" \
    -s trustEmail=true \
    -s storeToken=false \
    -s linkOnly=false \
    -s firstBrokerLoginFlowAlias="$FLOW_ALIAS" \
    -s "config.clientId=${CLIENT_ID}" \
    -s "config.clientSecret=${CLIENT_SECRET}" \
    -s "config.defaultScope=openid profile email" \
    -s config.syncMode=IMPORT
  echo "[keycloak-init] Updated Google Identity Provider (enabled=${ENABLED})."
else
  "$KCADM" create identity-provider/instances -r "$REALM" \
    -s alias=google \
    -s displayName=Google \
    -s providerId=google \
    -s enabled="$ENABLED" \
    -s trustEmail=true \
    -s storeToken=false \
    -s linkOnly=false \
    -s firstBrokerLoginFlowAlias="$FLOW_ALIAS" \
    -s "config.clientId=${CLIENT_ID}" \
    -s "config.clientSecret=${CLIENT_SECRET}" \
    -s "config.defaultScope=openid profile email" \
    -s config.syncMode=IMPORT
  echo "[keycloak-init] Created Google Identity Provider (enabled=${ENABLED})."
fi

if ! "$KCADM" get identity-provider/instances/google/mappers -r "$REALM" --fields name --format csv --noquotes | grep -qx "google-picture"; then
  "$KCADM" create identity-provider/instances/google/mappers -r "$REALM" \
    -s name=google-picture \
    -s identityProviderAlias=google \
    -s identityProviderMapper=google-user-attribute-mapper \
    -s config.syncMode=INHERIT \
    -s config.jsonField=picture \
    -s config.userAttribute=picture
  echo "[keycloak-init] Created 'google-picture' IdP mapper."
else
  echo "[keycloak-init] 'google-picture' IdP mapper already exists."
fi

echo "[keycloak-init] Configuration complete."
