import { resolveMapReturnPath } from './mapReturnContext.js';
import { resolveDirectoryReturnPath } from './cityReturnPath.js';
import { withArmyRegistryList } from './armyRegistryDeskUi.js';

// Ekrani vojski u varijanti Štab (REQ-SW-957): naslov spiska, filter Moje/Sve, putanja detalja i povratak na mapu.
// Ovlašćenja ostaju ista: SP/MP otvara samo svoje vojske (REQ-SW-599, REQ-SW-615), GM sve.

function resolveArmyListHeading({ mineOnly = false, usesSeats = false } = {}) {
  if (mineOnly) {
    return { title: 'Moje vojske', description: 'Vojske tvojih država. Klik bira vojsku, drugi klik ili Enter otvara njen raspored.' };
  }
  if (usesSeats) {
    return { title: 'Sve vojske', description: 'Sve vojske u partiji. Svoje otvaraš, tuđe su samo za pregled u spisku.' };
  }
  return { title: 'Vojske', description: 'Klik bira vojsku, drugi klik ili Enter otvara njen raspored i organizaciju.' };
}

// Filter igrača: "Moje" je ruta prečice Moje vojske (?mine=1), "Sve" je javni spisak. GM nema filter.
function buildArmyFilterTabs(armies = [], ownsState = () => false) {
  const mine = armies.filter((army) => ownsState(army.stateId)).length;
  return [
    { key: 'mine', label: 'Moje', badge: String(mine) },
    { key: 'all', label: 'Sve', badge: String(armies.length) }
  ];
}

// Prva karika putanje detalja vodi na spisak odakle igrač otvara svoje vojske.
function resolveArmyCrumb(simulationId, { usesSeats = false, searchParams, explicitList = false } = {}) {
  const origin = searchParams && resolveDirectoryReturnPath(searchParams, simulationId, 'armies');
  if (origin) {
    const mine = new URLSearchParams(origin.split('?')[1]).get('mine') === '1';
    return { label: mine ? 'Moje vojske' : 'Vojske', to: explicitList ? withArmyRegistryList(origin) : origin };
  }
  const base = usesSeats
    ? { label: 'Moje vojske', to: `/simulations/${simulationId}/armies?mine=1` }
    : { label: 'Vojske', to: `/simulations/${simulationId}/armies` };
  return explicitList ? { ...base, to: withArmyRegistryList(base.to) } : base;
}

// Povratak na mapu (REQ-SW-956/#456): ?from= sa sačuvanim izborom ima prednost; inače obična mapa ako je partija ima.
function resolveArmyMapLink(searchParams, simulationId, hasMap) {
  const back = searchParams ? resolveMapReturnPath(searchParams, simulationId) : null;
  if (back) return { to: back, label: 'Nazad na mapu' };
  return hasMap ? { to: `/simulations/${simulationId}/map`, label: 'Otvori mapu' } : null;
}

export { buildArmyFilterTabs, resolveArmyCrumb, resolveArmyListHeading, resolveArmyMapLink };
