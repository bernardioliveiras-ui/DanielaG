param(
  [switch]$SkipDatabaseImport
)

$ErrorActionPreference = 'Stop'
$ProjectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $ProjectRoot

$Config = Get-Content '.\wrangler.jsonc' -Raw
if ($Config -match 'PREENCHER_COM_O_ID_DO_D1') {
  throw 'Edite wrangler.jsonc e substitua PREENCHER_COM_O_ID_DO_D1 pelo ID do banco D1 criado na sua conta Cloudflare.'
}

if (-not (Test-Path '.\node_modules\wrangler')) {
  npm install
  if ($LASTEXITCODE -ne 0) { throw 'Falha ao instalar o Wrangler.' }
}

if (-not $SkipDatabaseImport) {
  $files = @('.\db\schema.sql', '.\db\seed.sql') + @(Get-ChildItem '.\db\media-batches\batch-*.sql' | Sort-Object Name | ForEach-Object { $_.FullName })
  foreach ($file in $files) {
    Write-Host "Importando $file para D1..."
    npx wrangler d1 execute house-salles-db --remote --file=$file
    if ($LASTEXITCODE -ne 0) { throw "Falha ao importar $file. Corrija o problema e rode novamente." }
  }
}

Write-Host 'Publicando o site e a API no Cloudflare Workers...'
npx wrangler deploy
if ($LASTEXITCODE -ne 0) { throw 'Falha no deploy do Worker.' }
Write-Host 'Deploy concluído.'
