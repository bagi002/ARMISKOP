import { AIR_BASE_CONSTRUCTION_COST, AIR_BASE_UPKEEP_PER_TURN } from '../../../shared/movement/battleRules.js';

// Izbor lokacije vazduhoplovne baze (REQ-SW-357): celija koju drzi drzava korisnika, van grada.
function formatEur(amount) {
  return `${Number(amount).toLocaleString('sr-RS')} EUR`;
}

function resolveAirBaseSite({ target, holderByCell, states, cities, canCommand }) {
  const cell = target?.cell ?? target?.city?.cell;
  if (cell === undefined || cell === null) return { site: null, error: 'Klikni celiju kopna.' };
  if (target.kind === 'city' || cities.some((city) => Number(city.cell) === Number(cell))) {
    return { site: null, error: 'Svaki grad je vec baza; izaberi celiju van grada.' };
  }
  if (target.kind === 'airBase') return { site: null, error: 'Na ovoj celiji vec postoji vazduhoplovna baza.' };
  const holder = holderByCell.get(Number(cell));
  const state = states.find((entry) => Number(entry.id) === Number(holder));
  if (!state) return { site: null, error: 'Celija nema drzavu.' };
  if (!canCommand(state.id)) return { site: null, error: 'Baza se gradi samo na teritoriji svoje drzave.' };
  return { site: { cell: Number(cell), stateId: Number(state.id), stateName: state.name }, error: '' };
}

const AIR_BASE_COST_LABEL = `Izgradnja ${formatEur(AIR_BASE_CONSTRUCTION_COST)} iz vojne kase, odrzavanje ${formatEur(AIR_BASE_UPKEEP_PER_TURN)} po potezu.`;

export { AIR_BASE_COST_LABEL, formatEur, resolveAirBaseSite };
