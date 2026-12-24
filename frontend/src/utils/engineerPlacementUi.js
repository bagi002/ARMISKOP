import { pickPlural } from '../../../shared/naming/plural.js';
import { formatEur } from './cityEconomyUi.js';

// Raspored inženjera na ekranu Narod (REQ-SW-1448). Ključ je status iz registra, pa dio trake otvara isti spisak.
const PLACES = Object.freeze([
  { key: 'government', label: 'U vladi' },
  { key: 'employed', label: 'U fabrikama' },
  { key: 'diplomat', label: 'Diplomate' },
  { key: 'unemployed', label: 'Slobodni' }
]);

function engineersHref(simulationId, stateId, { status = '', isMine = false } = {}) {
  const query = new URLSearchParams({ scope: isMine ? 'mine' : 'all', state: String(stateId), place: 'work' });
  if (status) query.set('status', status);
  return `/simulations/${simulationId}/engineers?${query}`;
}

function buildPlacement({ simulationId, stateId, placement, isMine = false }) {
  const total = PLACES.reduce((sum, { key }) => sum + placement[key], 0);
  return {
    total,
    parts: PLACES.map(({ key, label }) => ({
      key, label, count: placement[key],
      percent: total > 0 ? (placement[key] / total) * 100 : 0,
      href: engineersHref(simulationId, stateId, { status: key, isMine })
    })),
    republics: placement.byState.map((entry) => ({ ...entry, href: engineersHref(simulationId, entry.stateId, { isMine }) }))
  };
}

const FREE = ['slobodan inženjer', 'slobodna inženjera', 'slobodnih inženjera'];

// Šta igrač dobija od slobodnih. U fabrike ulaze sami u obračunu, a u vladu i ambasade ih postavlja igrač.
function describeOffer({ unemployed, offer }) {
  if (!unemployed) return '';
  if (!offer.count) return 'Nijedna fabrika ih sada ne može primiti. Izgradi fabriku, imenuj ih u vladu ili pošalji u ambasadu.';
  const who = `U fabrike ${pickPlural(offer.count, ['može', 'mogu', 'može'])} ući ${offer.count} ${pickPlural(offer.count, FREE)}`;
  const gain = Math.round(offer.incomeGain);
  return gain > 0
    ? `${who}, što donosi oko +${formatEur(gain)} po potezu. Zapošljavaju se sami u obračunu poteza.`
    : `${who}. Prihod se ne mijenja, ali ulaganje u fabriku je jeftinije, a njen nivo sporije pada. Zapošljavaju se sami u obračunu poteza.`;
}

export { buildPlacement, describeOffer, engineersHref };
