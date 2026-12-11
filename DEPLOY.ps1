param([switch]$SkipDatabaseImport)

$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if (-not (Test-Path '.\node_modules\wrangler')) {
  npm install
  if ($LASTEXITCODE -ne 0) { throw 'Falha ao instalar o Wrangler.' }
}

if ($SkipDatabaseImport) {
  npm run deploy -- --skip-import
} else {
  npm run deploy
}
if ($LASTEXITCODE -ne 0) { throw 'Falha ao preparar o D1 ou publicar o Worker.' }
