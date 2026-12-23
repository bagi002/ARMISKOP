import { resolveModeCapabilities } from '../../../shared/game/gameModes.js';
import { describeMapAvailability, formatMapSize, formatPlayers, resolveMapActions } from './mapCatalogUi.js';

// Biblioteka partija i katalog scenarija u rasporedu lista–pregled (REQ-SW-960). Sve iz postojećih podataka
// (GET /simulations, GET /maps); karta se crta samo za izabranu stavku.

const PREVIEW_DELAY_MS = 220;

// Uloga na ovom računaru: GM vidi sve, MP sa zapamćenim sjedištem nastavlja kao taj igrač, MP bez sjedišta
// bira igrača pri ulasku, SP vodi svog jedinog igrača ako je poznat.
function resolveEntryRole(entry) {
  if (!entry) return null;
  const capabilities = resolveModeCapabilities(entry.mode.key);
  if (!capabilities.usesSeats) return 'Game master · sve države';
  if (entry.continueAs) return `Igrač ${entry.continueAs.name}`;
  if (entry.mode.key === 'single_player') return entry.players.length === 1 ? `Igrač ${entry.players[0].name}` : null;
  return 'Igrača biraš pri ulasku';
}

function buildSavedGameFacts(entry) {
  const role = resolveEntryRole(entry);
  return [
    { label: 'Potez', value: entry.turnNumber, numeric: true },
    { label: 'Datum', value: entry.dateLabel },
    { label: 'Države', value: entry.stateCount, numeric: true },
    role ? { label: 'Uloga', value: role, span: 3 } : null
  ].filter(Boolean);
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
  PREVIEW_DELAY_MS, buildSavedGameFacts, buildScenarioFacts, buildScenarioItems, findScenarioForGame,
  groupScenariosByStatus, resolveEntryRole, resolveScenarioActions, resolveScenarioStatus, sourceLabel
};
