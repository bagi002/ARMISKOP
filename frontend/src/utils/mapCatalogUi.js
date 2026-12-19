import { buildLayoutEntries, layoutKey } from '../../../shared/map/index.js';

// Katalog mapa (REQ-SW-578): opisi plocica i zahtjev za mini-pregled (isti generator kao kreiranje partije).
function formatMapSize(km2) {
  const value = Number(km2) || 0;
  if (value >= 400000) return `Velika · ${Math.round(value / 1000).toLocaleString('sr-RS')} hilj. km²`;
  if (value >= 200000) return `Srednja · ${Math.round(value / 1000).toLocaleString('sr-RS')} hilj. km²`;
  return `Mala · ${Math.round(value / 1000).toLocaleString('sr-RS')} hilj. km²`;
}

function formatPlayers(range) {
  if (!range) return '';
  return range.min === range.max ? `${range.min} igrač` : `${range.min}–${range.max} igrača`;
}

function formatStateCount(summary) {
  const extra = summary.territoryCount > summary.stateCount ? ` (${summary.territoryCount} teritorija)` : '';
  return `${summary.stateCount} država${extra}`;
}

// Zahtjev za worker rasporeda: kontinent iz seed-a, km² i polozaja; boje po kljucu rasporeda.
function buildPreviewRequest(template) {
  if (!template?.seed || !Array.isArray(template.states)) return null;
  const entries = buildLayoutEntries(template.states).filter((entry) => entry.km2 > 0)
    .map((entry) => ({ key: entry.key, km2: entry.km2, groupKey: entry.groupKey ?? null }));
  if (!entries.length) return null;
  const anchors = {};
  const colors = {};
  template.states.forEach((state, stateIndex) => {
    const territories = state.type === 'confederation'
      ? (state.memberStates ?? []).map((member, memberIndex) => [layoutKey(stateIndex, memberIndex), member])
      : [[layoutKey(stateIndex), state]];
    territories.forEach(([key, territory]) => {
      if (territory.anchor) anchors[key] = territory.anchor;
      colors[key] = territory.color ?? state.color ?? '#6b7a6f';
    });
  });
  // Gotova geografija (REQ-SW-594) se crta kakva jeste; ostale mape generise isti generator kao kreiranje.
  if (template.geography) return { request: { mode: 'fixed', geography: template.geography }, colors };
  return { request: { mode: 'continent', seed: template.seed, entries, anchors, wishes: [] }, colors };
}

// Akcije nad mapom u katalogu "Scenariji" (REQ-SW-585, REQ-SW-605, REQ-SW-960): primarni CTA "Pokreni" otvara
// čarobnjak s ovom mapom (?map=);
// Uredi je sekundarno (ugradjena kao osnova nove mape, moja se mijenja). Brise se samo moja.
// Mapa sa rucnom geografijom (REQ-SW-594) se u editoru uredjuje cetkom nad celijama.
function describeMapAvailability(map) {
  return map?.comingSoon ? 'Ovaj scenario je u pripremi. Izaberi dostupnu mapu.' : '';
}

function resolveMapActions(map) {
  const isCustom = map?.source === 'custom';
  const enabled = Boolean(map) && !map.comingSoon;
  return {
    canEdit: enabled,
    editLabel: isCustom ? 'Uredi' : 'Uredi kao novu',
    canDelete: isCustom,
    canDuplicate: enabled,
    editPath: enabled ? `/maps/${map.id}/edit` : null,
    newGameLabel: 'Pokreni',
    newGamePath: enabled ? `/simulations/new?map=${encodeURIComponent(map.id)}` : null
  };
}

// Moje mape prve (najskorije izmijenjene), zatim ugradjene redom iz kataloga.
function sortMapLibrary(maps) {
  const custom = (maps ?? []).filter((map) => map.source === 'custom')
    .sort((left, right) => String(right.updatedAt ?? '').localeCompare(String(left.updatedAt ?? '')));
  return [...custom, ...(maps ?? []).filter((map) => map.source !== 'custom')];
}

export { buildPreviewRequest, describeMapAvailability, formatMapSize, formatPlayers, formatStateCount, resolveMapActions, sortMapLibrary };
