#!/bin/sh
set -eu
TARGET=${1:?usage: ROLLBACK.sh <project-copy-root>}
HERE=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
tracked='package.json src/LedgerHome.tsx src/style.css tests/hosted-migration-runner.test.mjs tests/migration.local.mjs tests/pwa.test.mjs tests/schema-contract.test.mjs'
for file in $tracked; do
  mkdir -p "$TARGET/$(dirname "$file")"
  cp "$HERE/BASELINE_FILE/$file" "$TARGET/$file"
done
for file in scripts/apply-hosted-0010.mjs scripts/apply-hosted-0010.ps1 src/MonthlyBudgets.tsx src/monthly-budget.d.mts src/monthly-budget.mjs supabase/migrations/0010_monthly_budgets.sql tests/monthly-budget.test.mjs; do
  rm -f "$TARGET/$file"
done
