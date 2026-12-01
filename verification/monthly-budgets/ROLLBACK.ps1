param([Parameter(Mandatory=$true)][string]$Target)
$ErrorActionPreference='Stop'
$here=Split-Path -Parent $MyInvocation.MyCommand.Path
$tracked=@('package.json','src/LedgerHome.tsx','src/style.css','tests/hosted-migration-runner.test.mjs','tests/migration.local.mjs','tests/pwa.test.mjs','tests/schema-contract.test.mjs')
foreach($file in $tracked){$dest=Join-Path $Target $file; New-Item -ItemType Directory -Force -Path (Split-Path -Parent $dest)|Out-Null; Copy-Item -LiteralPath (Join-Path $here "BASELINE_FILE/$file") -Destination $dest -Force}
$added=@('scripts/apply-hosted-0010.mjs','scripts/apply-hosted-0010.ps1','src/MonthlyBudgets.tsx','src/monthly-budget.d.mts','src/monthly-budget.mjs','supabase/migrations/0010_monthly_budgets.sql','tests/monthly-budget.test.mjs')
foreach($file in $added){$dest=Join-Path $Target $file; if(Test-Path -LiteralPath $dest){Remove-Item -LiteralPath $dest -Force}}
'Rolled back monthly-budget source changes; hosted additive schema left untouched.'
