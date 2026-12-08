document.addEventListener("DOMContentLoaded", async () => {
  const grid = document.getElementById("technicalCatalogGrid");
  if (!grid) return;
  const esc = value => typeof CFS?.escape === "function" ? CFS.escape(String(value ?? "")) : String(value ?? "").replace(/[&<>\"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[char]));
  try {
    const response = await fetch("/api/public/shop/catalog", { credentials: "same-origin", headers: { accept: "application/json" } });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Technischer Katalog nicht verfügbar");
    const products = Array.isArray(data.products) ? data.products : [];
    grid.innerHTML = products.length ? products.map(product => { const preview = product.preview_url ? `<img src="${esc(product.preview_url)}" alt="" loading="lazy">` : `<strong>${esc(product.design_key || product.title)}</strong>`; return `<article class="shop-card shop-bundle-card"><div class="shop-bundle-visual">${preview}<span class="shop-card-type">TECHNISCHER KATALOG</span><span class="shop-card-platform">${esc((product.platforms || ["OBS"]).join(" · ").toUpperCase())}</span></div><div class="shop-card-copy"><div class="shop-card-heading"><span>${esc((product.categories || []).join(" · "))}</span><span>VORSCHAU</span></div><h2>${esc(product.title)}</h2><p>${esc(product.description || "Technischer Produktentwurf ohne Checkout.")}</p></div><div class="shop-card-actions"><a class="secondary" href="${esc(product.detail_url)}">DETAILS ANSEHEN</a></div></article>`; }).join("") : '<div class="shop-empty">Noch keine technisch freigegebenen Produkte.</div>';
  } catch (error) {
    grid.innerHTML = `<div class="shop-empty shop-workflow-empty"><strong>Technischer Katalog derzeit nicht verfügbar.</strong><span>${esc(error.message || "Schema oder Backend nicht verfügbar")}</span></div>`;
  }
});
