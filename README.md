# House Salles no Cloudflare

Projeto recriado a partir do backup WordPress enviado. O frontend e a API rodam em Cloudflare Workers; imóveis, descrições, contatos, logos e fotos selecionadas ficam no D1. O projeto não usa R2.

O Worker está nomeado `danielag` para corresponder ao endereço `danielag.bernardioliveiras.workers.dev`. Publicar com essa configuração substitui o Worker `danielag` da conta Cloudflare autenticada.

## O que foi levado

- 109 imóveis publicados no backup, com busca por cidade, tipo, transação e dormitórios.
- 20 cartões na primeira tela; “Carregar mais” abre os seguintes em grupos de 20.
- Descrições, valores, características e até 6 fotos por imóvel.
- Logos, imagens da apresentação, política de privacidade, Instagram, telefones de WhatsApp e créditos do rodapé encontrados no backup.
- Layout responsivo com roxo `#4a01c6`, azul `#4657a6` e tipografia Oxygen.
- As imagens foram otimizadas para WebP e gravadas como BLOBs no D1. O Worker entrega cada imagem por `/media/<id>`.

## Preparar a conta Cloudflare

1. Descompacte esta pasta e abra um terminal nela.
2. Crie um banco D1 chamado `house-salles-db` no painel Cloudflare ou rode `npx wrangler d1 create house-salles-db`.
3. Copie o `database_id` gerado para `database_id` em `wrangler.jsonc`.
4. Rode `npx wrangler login` para autenticar a conta.
5. No PowerShell, execute `.\DEPLOY.ps1`.

O script importa o schema, os imóveis e os lotes de fotos no D1 remoto, depois publica o Worker. O primeiro deploy pode demorar por causa da carga inicial das imagens.

## Desenvolvimento local

```powershell
npm install
npx wrangler d1 execute house-salles-db --local --file=./db/schema.sql
npx wrangler d1 execute house-salles-db --local --file=./db/seed.sql
npm run dev
```

Para popular imagens em uma base local, importe os arquivos `db/media-batches/batch-*.sql` usando `--local`.

## Atualizar o conteúdo

Os dados vieram de uma cópia de 25/01/2023. Confirme disponibilidade, preços, contatos e a política de privacidade antes de apontar um domínio ou divulgar o site. O WordPress tinha 109 imóveis publicados na data do backup; o projeto não tenta recriar o painel administrativo nem os plugins antigos. A manutenção do catálogo pode ser feita no D1 ou por uma futura área administrativa.

## Estrutura

- `src/index.js`: API, páginas de imóveis, entrega de imagens e fallback do frontend.
- `public/`: interface responsiva.
- `db/schema.sql`: estrutura D1.
- `db/seed.sql`: dados públicos do site e os 109 imóveis.
- `db/media-batches/`: fotos e logos otimizados, em BLOBs divididos em comandos pequenos para respeitar os limites de D1.
- `db/media-manifest.json`: relação entre imagens selecionadas e arquivos do backup.

Nenhum usuário, senha, log, estatística de acesso ou dado interno de plugin WordPress foi migrado.
