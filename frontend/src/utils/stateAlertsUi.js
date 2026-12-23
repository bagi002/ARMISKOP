import { formatEur, formatPercent, formatPopulation } from './cityEconomyUi.js';
import { formatSignedPopulation } from './stateEconomyStatsUi.js';

const HIGH_UNEMPLOYMENT_PERCENT = 25;
const TONE_ORDER = { bad: 0, warn: 1, info: 2 };

function unemploymentAlert(state) {
  if (state.cityCount === 0 || state.unemploymentPercent < HIGH_UNEMPLOYMENT_PERCENT) return null;
  return {
    key: 'unemployment',
    tone: state.unemploymentPercent >= 50 ? 'bad' : 'warn',
    title: `${formatPercent(state.unemploymentPercent)} stanovnika je bez posla`,
    detail: `Nedostaje ${formatPopulation(state.unemployed)} radnih mjesta. Nove fabrike i visi nivoi postojećih donose posao i porez.`,
    action: { label: 'Gradovi', tab: 'cities' }
  };
}

function decliningAlert(state) {
  if (!state.decliningFactoryCount) return null;
  return {
    key: 'declining',
    tone: 'bad',
    title: `${state.decliningFactoryCount} fabrika pada nivo sljedećeg poteza`,
    detail: 'Bez ulaganja XP-a gube radna mjesta i profit.',
    action: { label: 'Fabrike', tab: 'factories' }
  };
}

function occupationAlert(state) {
  if (!state.occupiedCityCount) return null;
  return {
    key: 'occupation',
    tone: 'bad',
    title: `${state.occupiedCityCount} okupiranih gradova`,
    detail: `Gubitak ${formatEur(state.occupationPenalty)} prihoda po potezu do mirovnog sporazuma.`,
    action: { label: 'Gradovi', tab: 'cities' }
  };
}

// Ista promjena kao na plocici "Stanovnici" (REQ-SW-1384). Rodjeni, umrli i seobe su samo dio te promjene;
// ostatak su vojska, mobilizacija i gradovi koji su promijenili drzavu.
function populationAlert(state, populationChange) {
  const change = Math.round(Number(populationChange) || 0);
  if (change >= 0) return null;
  const natural = Math.round(Number(state.lastChange) || 0);
  const other = change - natural;
  return {
    key: 'population',
    tone: 'warn',
    title: `Stanovništvo opada (${formatSignedPopulation(change)} prema prošlom potezu)`,
    detail: other === 0
      ? 'Umrli i odseljeni su brojniji od rođenih i doseljenih. Posao i infrastruktura zadržavaju ljude.'
      : `Rođeni, umrli i seobe: ${formatSignedPopulation(natural)}. Vojska i promjena gradova: ${formatSignedPopulation(other)}.`,
    action: { label: 'Stanovništvo', tab: 'people' }
  };
}

function educationAlerts(state, education) {
  if (!education) return [];
  const alerts = [];
  if (education.gdp?.isRisk) {
    alerts.push({
      key: 'brain-drain',
      tone: 'warn',
      title: 'Rizik odliva mozgova',
      detail: 'BDP po stanovniku je ispod 75% svjetskog prosjeka, pa inženjeri mogu otići u bogatije države.',
      action: { label: 'Obrazovanje', tab: 'education' }
    });
  }
  if (state.canManage && education.universityCount === 0 && state.cityCount > 0) {
    alerts.push({
      key: 'no-university',
      tone: 'info',
      title: 'Država nema univerzitet',
      detail: 'Inženjeri sa univerziteta smanjuju broj potrebnih radnika, povećavaju profit i pojeftinjuju razvoj fabrika.',
      action: state.capital ? { label: 'Izgradi u glavnom gradu', cityId: state.capital.id } : null
    });
  }
  return alerts;
}

// Sta trazi paznju igraca na pregledu drzave, od najhitnijeg; prazna lista znaci da je drzava stabilna.
function buildStateAlerts(state, education, { populationChange = null } = {}) {
  const alerts = [
    state.isExile && state.canManage ? {
      key: 'exile',
      tone: 'bad',
      title: 'Država je u egzilu',
      detail: 'Nema teritoriju; ustankom može povratiti gradove.',
      action: { label: 'Ustanak', tab: 'uprising' }
    } : null,
    decliningAlert(state),
    occupationAlert(state),
    unemploymentAlert(state),
    populationAlert(state, populationChange),
    ...educationAlerts(state, education)
  ].filter(Boolean);
  return alerts.sort((left, right) => TONE_ORDER[left.tone] - TONE_ORDER[right.tone]);
}

export { buildStateAlerts };
