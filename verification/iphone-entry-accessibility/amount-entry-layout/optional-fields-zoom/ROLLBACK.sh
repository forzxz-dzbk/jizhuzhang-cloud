#!/bin/sh
set -eu
TARGET_ROOT=${1:?usage: ROLLBACK.sh TARGET_PROJECT_COPY}
BASELINE_DIR=$(CDPATH= cd -- "$(dirname -- "$0")/BASELINE_FILE" && pwd)
cp "$BASELINE_DIR/src/LedgerHome.tsx" "$TARGET_ROOT/src/LedgerHome.tsx"
cp "$BASELINE_DIR/src/style.css" "$TARGET_ROOT/src/style.css"
cp "$BASELINE_DIR/tests/quick-entry-layout.test.mjs" "$TARGET_ROOT/tests/quick-entry-layout.test.mjs"
cp "$BASELINE_DIR/tests/quick-entry-amount.test.mjs" "$TARGET_ROOT/tests/quick-entry-amount.test.mjs"
