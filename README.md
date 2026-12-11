# House Salles no Cloudflare

O Worker atende o catálogo e as páginas de imóveis. O D1 guarda anúncios, descrições, fotos e dados da marca. A primeira tela do catálogo mostra 20 imóveis.

## Publicação

1. Mantenha o Worker com o nome `danielag`.
2. Em `wrangler.jsonc`, preencha `database_id` com o ID do D1 `house-salles-db` da conta.
3. No Cloudflare Workers Builds, defina **Deploy command** como `npm run deploy`.
4. Rode o deploy. O comando cria as tabelas, importa o conteúdo do backup, verifica a carga e publica o Worker. Nos próximos builds ele usa o indicador salvo no D1 para pular a carga já concluída.

No PowerShell, com a conta autenticada via `npx wrangler login`, execute `./DEPLOY.ps1`. Se o D1 já estiver completo e você quiser atualizar somente o código, use `./DEPLOY.ps1 -SkipDatabaseImport`.

A carga insere os registros ausentes do backup de janeiro de 2023 e preserva os registros que já existem. Revise preços e disponibilidade antes de usar os anúncios em campanhas. Se a carga falhar, o script interrompe o deploy e mostra a operação que falhou.

## Ambiente local

```powershell
npm install
npx wrangler d1 execute DB --local --file=./db/schema.sql
npx wrangler d1 execute DB --local --file=./db/seed.sql
Get-ChildItem ./db/media-batches/batch-*.sql | Sort-Object Name | ForEach-Object {
  npx wrangler d1 execute DB --local --file=$_.FullName
  if ($LASTEXITCODE -ne 0) { throw "Falha ao carregar $($_.Name)" }
}
npm run dev
```
