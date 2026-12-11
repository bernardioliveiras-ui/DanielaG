import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

process.chdir(fileURLToPath(new URL("../", import.meta.url)));
const skipImport = process.argv.includes("--skip-import");
const { database_id: databaseId } = JSON.parse(readFileSync("wrangler.jsonc", "utf8")).d1_databases[0];
if (!/^[a-f0-9-]{36}$/i.test(databaseId)) {
  throw new Error("Configure o ID do D1 existente no wrangler.jsonc.");
}
const cli = fileURLToPath(new URL("../node_modules/wrangler/bin/wrangler.js", import.meta.url));

function wrangler(args, capture = false) {
  const result = spawnSync(process.execPath, [cli, ...args], {
    encoding: "utf8",
    stdio: capture ? ["ignore", "pipe", "inherit"] : "inherit"
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`Wrangler falhou: ${args.join(" ")}`);
  return result.stdout;
}

const d1 = ["d1", "execute", "DB", "--remote", "--yes"];
function query(sql) {
  const output = wrangler([...d1, "--command", sql, "--json"], true);
  return JSON.parse(output)[0].results[0];
}

if (!skipImport) {
  wrangler([...d1, "--file", "db/schema.sql"]);
  const { ready } = query("SELECT EXISTS(SELECT 1 FROM site_content WHERE content_key = 'import_house_salles_2023_v1') AS ready");
  if (!ready) {
    const batches = readdirSync("db/media-batches")
      .filter((name) => /^batch-\d+\.sql$/.test(name))
      .sort()
      .map((name) => `db/media-batches/${name}`);
    for (const file of ["db/seed.sql", ...batches]) {
      console.log(`Carregando ${file} no D1...`);
      wrangler([...d1, "--file", file]);
    }
    const { media } = query(`SELECT count(*) AS media FROM (
      SELECT a.media_key FROM media_assets a JOIN media_chunks c USING (media_key)
      GROUP BY a.media_key HAVING sum(length(c.data)) = a.byte_length
    )`);
    if (media < 701) throw new Error(`Importação incompleta: ${media} mídias no D1.`);
    query("INSERT OR IGNORE INTO site_content (content_key, content_value) VALUES ('import_house_salles_2023_v1', '1')");
  }
}
const { properties } = query("SELECT COUNT(*) AS properties FROM properties WHERE published = 1");
if (!properties) throw new Error("O D1 está sem imóveis publicados. Revise a importação.");
console.log(`D1 com ${properties} imóveis publicados.`);
wrangler(["deploy"]);
