const state = { properties: [], site: {}, visible: 20 };
const $ = (id) => document.getElementById(id);
const media = (key) => key ? `/media/${key}` : "";
const money = (value) => value ? Number(value).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }) : "Consulte";
const safe = (value = "") => String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
function waLink(phone, title = "") {
  const text = encodeURIComponent(`Olá, vim pelo site House Salles e gostaria de saber mais${title ? ` sobre ${title}` : " sobre os imóveis"}.`);
  return `https://wa.me/${String(phone).replace(/\D/g, "")}?text=${text}`;
}
function card(item) {
  const image = item.thumbnail_key || item.gallery?.[0];
  const transaction = (item.transaction_types || []).join(" / ") || "Imóvel";
  const specs = [item.bedrooms ? `${item.bedrooms} dorm.` : "", item.area_built ? `${item.area_built} m²` : "", item.parking ? `${item.parking} vagas` : ""].filter(Boolean);
  const gallery = [...new Set((item.gallery || []).filter((key) => key && key !== image))].slice(0, 4);
  return `<article class="property-card${item.featured ? " featured-card" : ""}"><a href="/imoveis/${encodeURIComponent(item.slug)}/" aria-label="Ver ${safe(item.title)}"><div class="card-image">${image ? `<img loading="lazy" src="${media(image)}" alt="${safe(item.title)}">` : ""}<span class="card-tag">${safe(transaction)}</span></div><div class="card-body"><span class="card-location">${safe(item.city || "Cotia e região")} · Cód. ${safe(item.code || "—")}</span><h2>${safe(item.title)}</h2><div class="card-specs">${specs.map((x) => `<span>${safe(x)}</span>`).join("")}</div><div class="card-price">${money(item.price_sale || item.price_rent)}</div><span class="card-link">Detalhes do imóvel →</span></div>${gallery.length ? `<div class="card-gallery">${gallery.map((key) => `<img loading="lazy" src="${media(key)}" alt="Foto do imóvel ${safe(item.code || item.title)}">`).join("")}</div>` : ""}</a></article>`;
}
function selectedProperties() {
  const transaction = $("filter-transaction").value;
  const city = $("filter-city").value;
  const type = $("filter-type").value;
  const rooms = Number($("filter-rooms").value || 0);
  let items = state.properties.filter((item) => (!transaction || (item.transaction_types || []).includes(transaction)) && (!city || item.city === city) && (!type || item.property_type === type) && (!rooms || Number(item.bedrooms || 0) >= rooms));
  const sort = $("sort-order").value;
  if (sort === "price-asc") items.sort((a,b) => (a.price_sale || a.price_rent || Infinity) - (b.price_sale || b.price_rent || Infinity));
  if (sort === "price-desc") items.sort((a,b) => (b.price_sale || b.price_rent || 0) - (a.price_sale || a.price_rent || 0));
  return items;
}
function renderGrid(reset = false) {
  if (reset) state.visible = 20;
  const items = selectedProperties();
  $("result-count").textContent = `${items.length} imóveis encontrados`;
  $("property-grid").innerHTML = items.length ? items.slice(0, state.visible).map(card).join("") : `<div class="empty-state">Não encontramos imóveis com esses filtros. Tente ampliar sua busca.</div>`;
  $("load-more").classList.toggle("hidden", state.visible >= items.length || !items.length);
}
function detailMarkup(item) {
  const pics = [...new Set([item.thumbnail_key, ...(item.gallery || [])].filter(Boolean))].slice(0, 6);
  const specs = [["Tipo", item.property_type], ["Cidade", item.city], ["Código", item.code], ["Dormitórios", item.bedrooms], ["Suítes", item.suites], ["Banheiros", item.bathrooms], ["Vagas", item.parking], ["Área construída", item.area_built ? `${item.area_built} m²` : ""], ["Área do terreno", item.area_land ? `${item.area_land} m²` : ""], ["Condomínio", item.condominium ? money(item.condominium) : ""]].filter(([,v]) => v !== null && v !== undefined && v !== "");
  const phones = state.site.whatsapp || [];
  return `<a class="detail-back" href="/#imoveis">← Voltar aos imóveis</a><h1 class="detail-title">${safe(item.title)}</h1><p class="detail-subtitle">${safe(item.city || "Cotia e região")} · Código ${safe(item.code || "—")} · ${(item.transaction_types || []).map(safe).join(" / ")}</p><div class="detail-gallery">${pics.map((key) => `<img src="${media(key)}" alt="${safe(item.title)}" loading="lazy">`).join("")}</div><div class="detail-columns"><div><span class="eyebrow purple">DETALHES DO IMÓVEL</span><div class="detail-description">${safe(item.description || "Consulte a equipe House Salles para mais informações.")}</div>${item.features?.length ? `<h3>Características</h3><p>${item.features.map(safe).join(" · ")}</p>` : ""}</div><aside class="detail-side"><div class="detail-price">${money(item.price_sale || item.price_rent)}</div><ul class="detail-list">${specs.map(([k,v]) => `<li><span>${safe(k)}</span><strong>${safe(v)}</strong></li>`).join("")}</ul><div class="detail-contact">${phones.map((p,i) => `<a target="_blank" rel="noopener" href="${waLink(p.number, item.title)}">WhatsApp${i ? ` ${i+1}` : ""} · ${safe(p.label || "Falar com corretor")}</a>`).join("")}</div></aside></div>`;
}
async function loadDetail(slug) {
  document.body.classList.add("is-detail");
  const response = await fetch(`/api/properties/${encodeURIComponent(slug)}`);
  if (!response.ok) { $("property-detail").innerHTML = `<p>Imóvel não encontrado.</p><a class="detail-back" href="/#imoveis">Voltar aos imóveis</a>`; }
  else { const item = await response.json(); $("property-detail").innerHTML = detailMarkup(item); }
  $("property-detail").classList.remove("hidden");
  window.scrollTo(0, 0);
}
function route() {
  const match = location.pathname.match(/^\/imoveis\/([^/]+)\/?$/);
  const privacy = location.pathname === "/privacy-policy/";
  document.body.classList.toggle("is-detail", Boolean(match || privacy));
  if (match) loadDetail(decodeURIComponent(match[1]));
  else if (privacy) {
    $("property-detail").innerHTML = `<a class="detail-back" href="/">← Voltar ao início</a><h1 class="detail-title">Política de Privacidade</h1><div class="detail-description">${safe(state.site.privacy_policy || "Consulte a House Salles sobre o uso de dados pessoais.")}</div>`;
    $("property-detail").classList.remove("hidden");
  } else $("property-detail").classList.add("hidden");
}
function fillFilters() {
  const cities = [...new Set(state.properties.map((p) => p.city).filter(Boolean))].sort((a,b) => a.localeCompare(b,"pt-BR"));
  const types = [...new Set(state.properties.map((p) => p.property_type).filter(Boolean))].sort((a,b) => a.localeCompare(b,"pt-BR"));
  $("filter-city").innerHTML += cities.map((x) => `<option>${safe(x)}</option>`).join("");
  $("filter-type").innerHTML += types.map((x) => `<option>${safe(x)}</option>`).join("");
}
function renderSite() {
  const logo = media(state.site.logo_key);
  $("brand-logo").src = logo; $("footer-logo").src = media(state.site.footer_logo_key || state.site.logo_key);
  if (state.site.hero_key) {
    const background = `url('${media(state.site.hero_key)}')`;
    $("site-header").style.backgroundImage = background;
    $("site-footer").style.backgroundImage = background;
  }
  if (state.site.about_key) $("about-photo").src = media(state.site.about_key);
  const people = state.site.about_people || [];
  const secondaryPhoto = people.find((person) => person.media_key && person.media_key !== state.site.about_key)?.media_key;
  if (secondaryPhoto) $("about-secondary").src = media(secondaryPhoto);
  else $("about-secondary").hidden = true;
  $("about-description").textContent = state.site.about || "Transações e vendas de imóveis em Cotia, Granja Viana e região.";
  $("instagram-link").href = state.site.instagram || "https://www.instagram.com/graciani_proinvest_/";
  const phones = state.site.whatsapp || [];
  const contactHtml = phones.map((p) => `<a href="${waLink(p.number)}" target="_blank" rel="noopener">WhatsApp · ${safe(p.label || "Fale conosco")}</a>`).join("");
  $("contact-actions").innerHTML = contactHtml;
  $("nav-contact").href = phones[0] ? waLink(phones[0].number) : "#contato";
  $("floating-whatsapp").href = phones[0] ? waLink(phones[0].number) : "#contato";
}
async function init() {
  const [site, properties] = await Promise.all([fetch("/api/site").then((r) => r.json()), fetch("/api/properties").then((r) => r.json())]);
  state.site = site; state.properties = properties;
  renderSite(); fillFilters(); renderGrid(); route();
  $("filter-toggle").addEventListener("click", () => {
    const panel = $("filter-panel");
    const open = panel.hidden;
    panel.hidden = !open;
    $("filter-toggle").setAttribute("aria-expanded", String(open));
  });
  $("clear-filters").addEventListener("click", () => {
    ["filter-transaction", "filter-city", "filter-type", "filter-rooms"].forEach((id) => { $(id).value = ""; });
    renderGrid(true);
  });
  ["filter-transaction","filter-city","filter-type","filter-rooms","sort-order"].forEach((id) => $(id).addEventListener("change", () => renderGrid(true)));
  $("load-more").addEventListener("click", () => { state.visible += 20; renderGrid(); });
  $("menu-toggle").addEventListener("click", () => { const open = $("main-nav").classList.toggle("open"); $("menu-toggle").setAttribute("aria-expanded", String(open)); });
  window.addEventListener("popstate", route);
}
init().catch((error) => { console.error(error); $("result-count").textContent = "Não foi possível carregar os imóveis."; });
