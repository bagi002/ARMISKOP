import { professionLabel } from '../../../shared/education/engineerTraits.js';
import { formatEur, resolveFactoryTone } from './cityEconomyUi.js';
import { resolveDevelopmentCompanyIncome } from '../../../shared/economy/developmentCompanyPolicy.js';

const STATUS_LABEL_BY_TONE = Object.freeze({
  bad: 'Pada sljedećeg poteza',
  warn: 'Blizu pada nivoa',
  good: 'Stabilna'
});

// Status po padu nivoa, istim pravilom kao za fabriku.
function resolveDevelopmentStatus(company) {
  const tone = resolveFactoryTone(company);
  return { tone, label: STATUS_LABEL_BY_TONE[tone] };
}

const describeIncome = (company) => (company.filledSeats === 0
  ? 'Nema inženjera, pa ne donosi ništa, a XP ipak opada.'
  : `Prihod od inženjera: ${formatEur(company.income)} po potezu.`);

// Koliko bi postojeći inženjeri donijeli na novom nivou; bez inženjera ulaganje samo otvara mjesta.
function resolveIncomeAtLevel(company, level) {
  return resolveDevelopmentCompanyIncome({ ...company, level }, company.computing ?? 1);
}

const professionName = (key) => professionLabel(key)?.toLowerCase() ?? key;

export { describeIncome, professionName, resolveDevelopmentStatus, resolveIncomeAtLevel };
