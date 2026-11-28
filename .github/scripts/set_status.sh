#!/usr/bin/env bash
# Set the board status of an issue: set_status.sh <issue number> <Todo|Doing|Blocked|Done|Never> [only if current status is one of: "Todo,"]
# Needs GH_TOKEN with the `project` scope (secret PROJECT_TOKEN). Board: https://github.com/users/Schleglti/projects/1
set -euo pipefail
N="$1"; TARGET="$2"; ONLY_IF="${3:-}"
OWNER=Schleglti; NUM=1; REPO="${GITHUB_REPOSITORY:-Schleglti/hackatum-avelios-vip}"
PID=$(gh project view $NUM --owner $OWNER --format json --jq .id)
FID=$(gh project field-list $NUM --owner $OWNER --format json --jq '.fields[]|select(.name=="Status")|.id')
OID=$(gh project field-list $NUM --owner $OWNER --format json --jq ".fields[]|select(.name==\"Status\")|.options[]|select(.name==\"$TARGET\")|.id")
ITEM=$(gh project item-list $NUM --owner $OWNER --format json --limit 300 --jq ".items[]|select(.content.number==$N and .content.repository==\"$REPO\")|.id")
CUR=$(gh project item-list $NUM --owner $OWNER --format json --limit 300 --jq ".items[]|select(.content.number==$N and .content.repository==\"$REPO\")|.status // \"\"")
if [ -z "$ITEM" ]; then
  gh issue view "$N" --repo "$REPO" >/dev/null 2>&1 || { echo "#$N is not an issue, skipped"; exit 0; }
  ITEM=$(gh project item-add $NUM --owner $OWNER --url "https://github.com/$REPO/issues/$N" --format json --jq .id); CUR=""
fi
if [ -n "$ONLY_IF" ] && [[ ",$ONLY_IF," != *",$CUR,"* ]]; then echo "#$N stays '$CUR' (only moves from: $ONLY_IF)"; exit 0; fi
gh project item-edit --project-id "$PID" --id "$ITEM" --field-id "$FID" --single-select-option-id "$OID" >/dev/null
echo "#$N: '$CUR' -> $TARGET"
