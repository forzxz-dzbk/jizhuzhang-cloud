#!/bin/sh
set -eu
TARGET_ROOT=${1:?usage: ROLLBACK.sh TARGET_PROJECT_COPY}
BASELINE_DIR=$(CDPATH= cd -- "$(dirname -- "$0")/BASELINE_FILE" && pwd)
cp "$BASELINE_DIR/LedgerHome.tsx" "$TARGET_ROOT/src/LedgerHome.tsx"
cp "$BASELINE_DIR/ledger-default-categories.test.mjs" "$TARGET_ROOT/tests/ledger-default-categories.test.mjs"
