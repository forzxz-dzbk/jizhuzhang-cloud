param([Parameter(Mandatory=$true)][string]$TargetRoot)
$ErrorActionPreference = 'Stop'
$baseline = Join-Path $PSScriptRoot 'BASELINE_FILE'
Copy-Item (Join-Path $baseline 'src\style.css') (Join-Path $TargetRoot 'src\style.css') -Force
Copy-Item (Join-Path $baseline 'tests\quick-entry-layout.test.mjs') (Join-Path $TargetRoot 'tests\quick-entry-layout.test.mjs') -Force
