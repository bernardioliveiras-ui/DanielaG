const SITE_DEFAULTS = {
  title: "House Salles",
  description: "Transações e vendas de imóveis em Cotia, Granja Viana e região.",
  primaryColor: "#4a01c6",
  secondaryColor: "#4657a6"
};

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...headers }
  });
}

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

async function readSite(db) {
  try {
    const rows = await db.prepare("SELECT content_key, content_value FROM site_content").all();
    const values = Object.fromEntries((rows.results || []).map((row) => [row.content_key, row.content_value]));
    try { return { ...SITE_DEFAULTS, ...JSON.parse(values.site || "{}") }; }
    catch { return SITE_DEFAULTS; }
  } catch (error) {
    console.error("Falha ao consultar site_content no D1", error);
    return SITE_DEFAULTS;
  }
}

async function getProperties(db) {
  try {
    const result = await db.prepare(`
    SELECT id, slug, title, code, city, property_type, transaction_types_json,
      price_sale, price_rent, condominium, area_land, area_built, area_useful, substr(description, 1, 220) AS description,
      bedrooms, suites, bathrooms, parking, availability, features_json,
      gallery_json, thumbnail_key, video_url, featured
    FROM properties WHERE published = 1
    ORDER BY featured DESC, id DESC
    `).all();
    return (result.results || []).map((row) => ({
      ...row,
      transaction_types: parseJson(row.transaction_types_json),
      features: parseJson(row.features_json),
      gallery: parseJson(row.gallery_json)
    }));
  } catch (error) {
    console.error("Falha ao consultar properties no D1", error);
    throw error;
  }
}

function parseJson(value) {
  try { return JSON.parse(value || "[]"); } catch { return []; }
}

async function serveMedia(db, key) {
  if (!/^[a-f0-9]{32}$/.test(key)) return new Response("Not found", { status: 404 });
  try {
    const asset = await db.prepare(
      "SELECT mime_type, byte_length FROM media_assets WHERE media_key = ?"
    ).bind(key).first();
    if (!asset) return new Response("Not found", { status: 404 });
    const rows = await db.prepare(
      "SELECT data FROM media_chunks WHERE media_key = ? ORDER BY part"
    ).bind(key).all();
    const chunks = (rows.results || []).map((row) => new Uint8Array(row.data));
    const bytes = new Uint8Array(chunks.reduce((total, chunk) => total + chunk.byteLength, 0));
    if (bytes.byteLength !== asset.byte_length) {
      console.error("Arquivo incompleto no D1", key);
      return new Response("Imagem temporariamente indisponível", {
        status: 503, headers: { "cache-control": "no-store" }
      });
    }
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    return new Response(bytes, {
      headers: {
        "content-type": asset.mime_type,
        "content-length": String(bytes.byteLength),
        "cache-control": "public, max-age=31536000, immutable",
        "x-content-type-options": "nosniff"
      }
    });
  } catch (error) {
    console.error("Falha ao ler mídia no D1", error);
    return new Response("Mídia indisponível", { status: 503, headers: { "cache-control": "no-store" } });
  }
}

async function servePropertyPage(request, env, slug) {
  const property = await env.DB.prepare(
    "SELECT title, description, thumbnail_key, code, city FROM properties WHERE slug = ? AND published = 1"
  ).bind(slug).first();
  const page = await env.ASSETS.fetch(new Request(new URL("/", request.url), request));
  if (!property || !page.ok) return page;
  const site = await readSite(env.DB);
  const description = String(property.description || "").replace(/\s+/g, " ").slice(0, 155);
  const title = `${property.title} | ${site.title}`;
  const canonical = new URL(`/imoveis/${encodeURIComponent(slug)}/`, request.url).toString();
  const image = property.thumbnail_key ? new URL(`/media/${property.thumbnail_key}`, request.url).toString() : "";
  let html = await page.text();
  html = html
    .replaceAll("{{PAGE_TITLE}}", escapeHtml(title))
    .replaceAll("{{PAGE_DESCRIPTION}}", escapeHtml(description))
    .replaceAll("{{PAGE_CANONICAL}}", escapeHtml(canonical))
    .replaceAll("{{PAGE_IMAGE}}", escapeHtml(image))
    .replaceAll("{{FAVICON_URL}}", site.favicon_key ? `/media/${site.favicon_key}` : "/favicon.ico");
  return new Response(html, { headers: { ...Object.fromEntries(page.headers), "content-type": "text/html; charset=utf-8" } });
}

async function serveHomePage(request, env) {
  const page = await env.ASSETS.fetch(new Request(new URL("/", request.url), request));
  if (!page.ok) return page;
  const site = await readSite(env.DB);
  let html = await page.text();
  html = html
    .replaceAll("{{PAGE_TITLE}}", escapeHtml(`${site.title} | Imóveis em Cotia e região`))
    .replaceAll("{{PAGE_DESCRIPTION}}", escapeHtml(site.description))
    .replaceAll("{{PAGE_CANONICAL}}", escapeHtml(new URL("/", request.url).toString()))
    .replaceAll("{{PAGE_IMAGE}}", "")
    .replaceAll("{{FAVICON_URL}}", site.favicon_key ? `/media/${site.favicon_key}` : "/favicon.ico");
  return new Response(html, { headers: { ...Object.fromEntries(page.headers), "content-type": "text/html; charset=utf-8" } });
}

export default {
  async fetch(request, env) {
    try {
      const url = new URL(request.url);
      const path = decodeURIComponent(url.pathname);

    if (path === "/api/site") return json(await readSite(env.DB));
    if (path === "/api/properties" && request.method === "GET") return json(await getProperties(env.DB));
    if (path.startsWith("/api/properties/") && request.method === "GET") {
      const slug = path.slice("/api/properties/".length).replace(/\/$/, "");
      const row = await env.DB.prepare(
        "SELECT * FROM properties WHERE slug = ? AND published = 1"
      ).bind(slug).first();
      if (!row) return json({ error: "Imóvel não encontrado" }, 404);
      return json({
        ...row,
        transaction_types: parseJson(row.transaction_types_json),
        features: parseJson(row.features_json),
        gallery: parseJson(row.gallery_json)
      });
    }
    if (path.startsWith("/media/") && request.method === "GET") {
      return serveMedia(env.DB, path.slice("/media/".length));
    }
    if (path.startsWith("/imoveis/")) {
      const slug = path.slice("/imoveis/".length).replace(/\/$/, "");
      return await servePropertyPage(request, env, slug);
    }
    if (path === "/" || path === "/index.html") return await serveHomePage(request, env);
      return env.ASSETS.fetch(request);
    } catch (error) {
      console.error("Falha não tratada ao processar requisição", error);
      return json({ error: "Serviço temporariamente indisponível. Verifique o banco D1 e tente novamente." }, 503, { "cache-control": "no-store" });
    }
  }
};
