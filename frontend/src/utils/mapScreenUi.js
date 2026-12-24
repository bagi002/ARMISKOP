import { formatPopulation, cityPath, statePath } from './cityEconomyUi.js';
import { formatMapKm2 } from './mapUi.js';

// Mapa kao glavni ekran (REQ-SW-586, UI-05): plutajuci paneli drzave i grada, Esc i traka alata.

// Klik na drzavu ili grad otvara plutajuci panel; ostali ciljevi (jedinice, bitke, baze) imaju svoje tokove.
function resolveMapSelection(target) {
  if (!target) return null;
  if (target.kind === 'city' && target.city) return { kind: 'city', key: `city-${target.city.id}`, city: target.city };
  if (target.kind === 'state' && target.stateKey !== undefined && target.stateKey !== null) {
    return { kind: 'state', key: `state-${target.stateKey}`, stateKey: String(target.stateKey) };
  }
  return null;
}

// Esc zatvara jedno po jedno, od najuzeg: pretraga entiteta, meni, izbor cilja, gradnja baze, jedinice, panel drzave/grada.
// Isti redoslijed imaju i paneli u desnom detalju, pa Esc uvijek zatvara ono sto se vidi (REQ-SW-955).
// null znaci da mapa nema sta da zatvori i Esc ide ljusci (meni pauze).
function resolveEscapeAction({ hasFinder = false, hasMenu = false, hasPendingOrder = false, isAirBaseActive = false, hasUnitSelection = false, hasSelection = false }) {
  if (hasFinder) return 'finder';
  if (hasMenu) return 'menu';
  if (hasPendingOrder) return 'pending';
  if (isAirBaseActive) return 'airBase';
  if (hasUnitSelection) return 'units';
  if (hasSelection) return 'selection';
  return null;
}

// Odluka za jedan pritisak Esc (REQ-SW-955). 'pass': dogadjaj ide dalje (otvoren spisak u HUD-u ili meni pauze);
// 'swallow': drzana tipka ne zatvara sljedeci sloj; 'blur': polje u panelu prvo gubi fokus; inace sloj koji se zatvara.
function resolveMapEscape(layers, { isOtherLayerOpen = false, isRepeat = false, isPanelField = false } = {}) {
  if (isOtherLayerOpen) return 'pass';
  if (isRepeat) return 'swallow';
  if (isPanelField && !layers.hasFinder) return 'blur';
  return resolveEscapeAction(layers) ?? 'pass';
}

function resolveMapPickOptions({ pending, isAirOnly }, { contextMenu }) {
  return { preferCity: ['garrison', 'rebase'].includes(pending?.type) || (contextMenu && isAirOnly), byCell: Boolean(pending) };
}

function findState(states, stateId) {
  return (states ?? []).find((state) => String(state.id) === String(stateId)) ?? null;
}

// Panel drzave: boja, povrsina, gradovi i glavni grad; link na /states/:id (svoja = Moja drzava, tudja = diplomatski pregled, REQ-SW-615).
function buildStatePanel({ stateKey, states, legend, cities, ownsState = () => true, simulationId }) {
  const state = findState(states, stateKey);
  if (!state) return null;
  const entry = (legend ?? []).find((item) => item.key === String(stateKey));
  const memberIds = new Set((states ?? []).filter((item) => String(item.confederationId) === String(state.id)).map((item) => String(item.id)));
  const own = (cities ?? []).filter((city) => String(city.stateId) === String(state.id) || memberIds.has(String(city.stateId)));
  const capital = own.find((city) => city.isCapital) ?? null;
  const isOwned = Boolean(ownsState(state.id));
  return {
    title: state.name,
    stateId: Number(state.id),
    color: state.color ?? null,
    eyebrow: state.isConfederation ? 'Konfederacija' : state.confederationName ? `Članica · ${state.confederationName}` : 'Država',
    facts: [
      { label: 'Teritorija', value: formatMapKm2(entry?.km2 ?? state.territoryKm2 ?? 0) },
      { label: 'Gradovi', value: String(own.length) },
      { label: 'Glavni grad', value: capital?.name ?? '—' }
    ],
    to: simulationId ? statePath(simulationId, state.id) : null,
    isOwned
  };
}

// Panel grada: stanovnici i drzava; "Otvori grad" vodi na stranicu grada kao ranije klik na grad (samo vlasnik).
function buildCityPanel({ city, states, ownsState = () => true, simulationId }) {
  if (!city) return null;
  const state = findState(states, city.stateId);
  const isOwned = Boolean(ownsState(city.stateId));
  return {
    title: city.name,
    stateId: Number(city.stateId),
    color: state?.color ?? null,
    eyebrow: city.isCapital ? 'Glavni grad' : 'Grad',
    facts: [
      { label: 'Stanovnici', value: formatPopulation(city.population ?? 0) },
      { label: 'Država', value: state?.name ?? '—' }
    ],
    to: isOwned && simulationId ? cityPath(simulationId, city.id) : null,
    isOwned
  };
}

function formatMapInfo(map) {
  const cells = (map?.landCells?.length ?? 0).toLocaleString('sr-RS');
  return `${cells} ćelija · ${map?.cellKm2 ?? 0} km² po ćeliji`;
}

export { buildCityPanel, buildStatePanel, formatMapInfo, resolveEscapeAction, resolveMapEscape, resolveMapPickOptions, resolveMapSelection };
