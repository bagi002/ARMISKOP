import { pickPlural } from '../../../shared/naming/plural.js';
import { professionLabel } from '../../../shared/education/index.js';
import { formatEur } from './cityEconomyUi.js';

// Raspored inženjera na ekranu Narod (REQ-SW-1448, REQ-SW-1747). Filter je status ili vrsta mjesta iz registra,
// pa dio trake otvara isti spisak.
const PLACES = Object.freeze([
  { key: 'government', label: 'U vladi', filter: { status: 'government' } },
  { key: 'factory', label: 'U fabrikama', filter: { kind: 'factory' } },
  { key: 'science', label: 'U centrima', filter: { kind: 'science' } },
  { key: 'development', label: 'U kompanijama', filter: { kind: 'development' } },
  { key: 'diplomat', label: 'Diplomate', filter: { status: 'diplomat' } },
  { key: 'unemployed', label: 'Slobodni', filter: { status: 'unemployed' } }
]);

function engineersHref(simulationId, stateId, { status = '', kind = '', isMine = false } = {}) {
  const query = new URLSearchParams({ scope: isMine ? 'mine' : 'all', state: String(stateId), place: 'work' });
  if (status) query.set('status', status);
  if (kind) query.set('kind', kind);
  return `/simulations/${simulationId}/engineers?${query}`;
}

function buildPlacement({ simulationId, stateId, placement, isMine = false }) {
  const counts = { ...placement, ...(placement.byKind ?? { factory: placement.employed, science: 0, development: 0 }) };
  const total = PLACES.reduce((sum, { key }) => sum + counts[key], 0);
  return {
    total,
    parts: PLACES.map(({ key, label, filter }) => ({
      key, label, count: counts[key],
      percent: total > 0 ? (counts[key] / total) * 100 : 0,
      href: engineersHref(simulationId, stateId, { ...filter, isMine })
    })),
    republics: placement.byState.map((entry) => ({ ...entry, href: engineersHref(simulationId, entry.stateId, { isMine }) }))
  };
}

const FREE = ['slobodan inženjer', 'slobodna inženjera', 'slobodnih inženjera'];

// Šta igrač dobija od slobodnih. Na slobodna mjesta ulaze sami u obračunu, a u vladu i ambasade ih postavlja igrač.
function describeOffer({ unemployed, offer }) {
  if (!unemployed) return '';
  if (!offer.count) return 'Sada nema slobodnog mjesta za njih. Izgradi fabriku, imenuj ih u vladu ili pošalji u ambasadu.';
  const who = `${offer.elsewhere ? 'Na slobodna mjesta' : 'U fabrike'} ${pickPlural(offer.count, ['može', 'mogu', 'može'])} ući ${offer.count} ${pickPlural(offer.count, FREE)}`;
  const gain = Math.round(offer.incomeGain);
  return gain > 0
    ? `${who}, što donosi oko +${formatEur(gain)} po potezu. Zapošljavaju se sami u obračunu poteza.`
    : `${who}. Prihod se ne mijenja, ali ulaganje u fabriku je jeftinije, a njen nivo sporije pada. Zapošljavaju se sami u obračunu poteza.`;
}

// „Računarstvo 3, Medicina 1“, najbrojnije prve.
function describeFreeByProfession(freeByProfession = {}) {
  return Object.entries(freeByProfession)
    .sort((left, right) => right[1] - left[1])
    .map(([key, count]) => `${professionLabel(key)} ${count}`)
    .join(', ');
}

function describeOpenSeats(openSeats) {
  if (!openSeats) return '';
  return `Slobodna mjesta sada: fabrike ${openSeats.factory}, naučni centri ${openSeats.science}, razvojne kompanije ${openSeats.development}.`;
}

export { buildPlacement, describeFreeByProfession, describeOffer, describeOpenSeats, engineersHref };
