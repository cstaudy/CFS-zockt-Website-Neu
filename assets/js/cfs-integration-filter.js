(() => {
  "use strict";

  const search = document.getElementById("integrationProviderSearch");
  const status = document.getElementById("integrationProviderSearchStatus");
  if (!search || !status) return;

  const groups = [...document.querySelectorAll("[data-provider-filter-group]")];
  const cardsIn = group => [...group.querySelectorAll("[data-provider-filter-card], #platformCapabilitiesGrid article")];

  function applyFilter() {
    const query = search.value.trim().toLocaleLowerCase("de");
    let total = 0;
    let visible = 0;

    for (const group of groups) {
      let groupVisible = 0;
      for (const card of cardsIn(group)) {
        total += 1;
        const matches = !query || card.textContent.toLocaleLowerCase("de").includes(query);
        card.hidden = !matches;
        if (matches) {
          visible += 1;
          groupVisible += 1;
        }
      }
      group.toggleAttribute("data-provider-filter-empty", Boolean(query) && groupVisible === 0);
    }

    if (!query) status.textContent = `${total} Verbindungen und Plattformhinweise werden angezeigt.`;
    else if (visible === 0) status.textContent = `Keine Verbindung für „${search.value.trim()}“ gefunden.`;
    else status.textContent = `${visible} von ${total} Verbindungen passen zu „${search.value.trim()}“.`;
  }

  search.addEventListener("input", applyFilter);
  const observer = new MutationObserver(applyFilter);
  for (const group of groups) observer.observe(group, { childList: true, subtree: true });
  applyFilter();
})();
