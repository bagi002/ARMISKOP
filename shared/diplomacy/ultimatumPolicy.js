import { ULTIMATUM_DEMANDS, ULTIMATUM_MAX_DEADLINE, ULTIMATUM_MIN_DEADLINE } from './treatyPolicy.js';

const ULTIMATUM_MAX_CELLS = 40;
const ULTIMATUM_TEXT_LIMIT = 400;

function positiveInteger(value) {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : null;
}

// Oblik zahtjeva ultimatuma (REQ-SW-368); stanje na mapi i budzet provjerava server pri slanju i prihvatanju.
function normalizeUltimatumTerms(terms = {}) {
  const deadlineTurns = Number(terms.deadlineTurns ?? ULTIMATUM_MIN_DEADLINE);
  if (!Number.isInteger(deadlineTurns) || deadlineTurns < ULTIMATUM_MIN_DEADLINE || deadlineTurns > ULTIMATUM_MAX_DEADLINE) {
    return { error: `Rok ultimatuma je od ${ULTIMATUM_MIN_DEADLINE} do ${ULTIMATUM_MAX_DEADLINE} poteza.` };
  }
  const demand = terms.demand;
  if (!ULTIMATUM_DEMANDS[demand]) return { error: 'Izaberi sta ultimatum trazi.' };
  const text = String(terms.text ?? '').trim().slice(0, ULTIMATUM_TEXT_LIMIT);
  const base = { deadlineTurns, demand, text };

  if (demand === 'cells') {
    const cellCount = positiveInteger(terms.cellCount);
    if (!cellCount || cellCount > ULTIMATUM_MAX_CELLS) return { error: `Ultimatum trazi od 1 do ${ULTIMATUM_MAX_CELLS} granicnih celija.` };
    return { terms: { ...base, cellCount } };
  }
  if (demand === 'city') {
    const cityId = positiveInteger(terms.cityId);
    return cityId ? { terms: { ...base, cityId } } : { error: 'Izaberi grad koji ultimatum trazi.' };
  }
  if (demand === 'money') {
    const amount = Math.round(Number(terms.amount));
    return Number.isFinite(amount) && amount > 0 ? { terms: { ...base, amount } } : { error: 'Iznos ultimatuma mora biti veci od nule.' };
  }
  const allyStateId = positiveInteger(terms.allyStateId);
  return allyStateId ? { terms: { ...base, allyStateId } } : { error: 'Izaberi savez iz koga drzava mora izaci.' };
}

export { ULTIMATUM_MAX_CELLS, normalizeUltimatumTerms };
