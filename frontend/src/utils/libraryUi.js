import { resolveModeCapabilities } from '../../../shared/game/gameModes.js';
import { formatRoundedCurrency } from './displayNumber.js';
import { describeMapAvailability, formatMapSize, formatPlayers, resolveMapActions } from './mapCatalogUi.js';
import { buildStateMiniMap } from './stateMiniMapUi.js';

// Biblioteka partija i katalog scenarija u rasporedu lista–pregled (REQ-SW-960). Sve iz postojećih podataka
// (GET /simulations, GET /maps); karta se crta samo za izabranu stavku.

const PREVIEW_DELAY_MS = 220;

// Uloga na ovom računaru: GM vidi sve, MP sa zapamćenim sjedištem nastavlja kao taj igrač, MP bez sjedišta
// bira igrača pri ulasku. Samostalna igra nema ulogu: umjesto igrača stoji država (REQ-SW-1460).
function resolveEntryRole(entry) {
  if (!entry) return null;
  const capabilities = resolveModeCapabilities(entry.mode.key);
  if (!capabilities.usesSeats) return 'Game master · sve države';
  if (entry.mode.key === 'single_player') return null;
  return entry.continueAs?.name ?? 'Igrača biraš pri ulasku';
}

function buildSavedGameFacts(entry) {
  const role = resolveEntryRole(entry);
  return [
    entry.myState ? { label: 'Moja država', value: entry.myState.name, span: 3 } : null,
    { label: 'Potez', value: entry.turnNumber, numeric: true },
    { label: 'Datum', value: entry.dateLabel },
    { label: 'Države', value: entry.stateCount, numeric: true },
    entry.myState ? { label: 'Kasa', value: formatRoundedCurrency(entry.myState.treasury), numeric: true, span: 2 } : null,
    { label: 'Posljednje igranje', value: entry.lastPlayedLabel },
    role ? { label: 'Uloga', value: role, span: 3 } : null
  ].filter(Boolean);
}

// Karta izabrane partije (REQ-SW-1460): sadašnje vlasništvo na cijeloj mapi, moja država sa članicama istaknuta.
// Granice su javne, pa slika nema sjenu magle rata ni gradove.
function buildSavedGameMap(record, stateId = null) {
  const mini = buildStateMiniMap(record, null, { wholeMap: true, focused: true });
  if (!mini) return null;
  const mine = new Set((record.states ?? []).filter((state) => stateId && (state.id === stateId || state.confederationId === stateId)).map((state) => String(state.id)));
  return {
    ...mini, fog: null, cities: [],
    regions: mini.regions.map((region) => ({ ...region, isMine: mine.has(region.key) }))
  };
}

const normalizeName = (value) => String(value ?? '').trim().toLowerCase();

// Karta scenarija za sačuvanu partiju: partija pamti samo ime mape, pa se traži u katalogu po imenu ili id-u.
// Bez pogotka (obrisana moja mapa, stari zapis) pregled je neutralan.
function findScenarioForGame(entry, catalog) {
  const needle = normalizeName(entry?.mapName);
  if (!needle || !Array.isArray(catalog)) return null;
  return catalog.find((map) => normalizeName(map.name) === needle || normalizeName(map.id) === needle) ?? null;
}

// Stanje scenarija u katalogu: u pripremi, ne može u partiju (problem šablona) ili spreman za pokretanje.
function resolveScenarioStatus(map) {
  if (!map) return { kind: 'none', canStart: false, label: '', reason: '' };
  if (map.comingSoon) return { kind: 'soon', canStart: false, label: 'Uskoro', reason: describeMapAvailability(map) };
  if (map.startProblem) return { kind: 'blocked', canStart: false, label: 'Ne može u partiju', reason: map.startProblem };
  return { kind: 'ready', canStart: true, label: '', reason: '' };
}

function buildScenarioFacts(map) {
  const territories = Number(map.territoryCount) || 0;
  const hasExtra = territories > (Number(map.stateCount) || 0);
  return [
    { label: 'Države', value: Number(map.stateCount) || 0, numeric: true },
    hasExtra ? { label: 'Teritorije', value: territories, numeric: true } : null,
    { label: 'Igrači', value: formatPlayers(map.recommendedPlayers) || '—' },
    { label: 'Početak', value: map.suggestedStartYear ?? '—', numeric: Boolean(map.suggestedStartYear) },
    { label: 'Veličina', value: formatMapSize(map.totalKm2), span: hasExtra ? 2 : 3 }
  ].filter(Boolean);
}

// Radnje kataloga: Pokreni samo kad scenarij može u partiju; uređivanje, dupliranje i brisanje ostaju odvojene radnje.
function resolveScenarioActions(map) {
  const actions = resolveMapActions(map);
  const status = resolveScenarioStatus(map);
  return { ...actions, canStart: status.canStart, startPath: status.canStart ? actions.newGamePath : null, startReason: status.reason };
}

// Redoslijed scenarija (#936): spremni, moje mape koje traže dopunu, pa "Uskoro" (sklopljeno na dnu).
function groupScenariosByStatus(maps) {
  const ready = [];
  const blocked = [];
  const soon = [];
  for (const map of maps ?? []) {
    const { kind } = resolveScenarioStatus(map);
    if (kind === 'ready') ready.push(map);
    else if (kind === 'blocked') blocked.push(map);
    else if (kind === 'soon') soon.push(map);
  }
  return { ready, blocked, soon, ordered: [...ready, ...blocked, ...soon] };
}

function buildScenarioItems(groups, showSoon = false) {
  const visible = showSoon ? groups.ordered : [...groups.ready, ...groups.blocked];
  return visible.map((map) => ({ ...map, key: map.id, muted: !resolveScenarioStatus(map).canStart }));
}

function sourceLabel(map) {
  return map?.source === 'custom' ? 'Moja' : 'Ugrađena';
}

export {
  PREVIEW_DELAY_MS, buildSavedGameFacts, buildSavedGameMap, buildScenarioFacts, buildScenarioItems, findScenarioForGame,
  groupScenariosByStatus, resolveEntryRole, resolveScenarioActions, resolveScenarioStatus, sourceLabel
};
