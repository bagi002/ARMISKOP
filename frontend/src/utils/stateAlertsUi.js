import { formatEur, formatPercent, formatPopulation } from './cityEconomyUi.js';

const HIGH_UNEMPLOYMENT_PERCENT = 25;
const TONE_ORDER = { bad: 0, warn: 1, info: 2 };

function unemploymentAlert(state) {
  if (state.cityCount === 0 || state.unemploymentPercent < HIGH_UNEMPLOYMENT_PERCENT) return null;
  return {
    key: 'unemployment',
    tone: state.unemploymentPercent >= 50 ? 'bad' : 'warn',
    title: `${formatPercent(state.unemploymentPercent)} stanovnika je bez posla`,
    detail: `Nedostaje ${formatPopulation(state.unemployed)} radnih mesta. Nove fabrike i visi nivoi postojecih donose posao i porez.`,
    action: { label: 'Gradovi', tab: 'cities' }
  };
}

function decliningAlert(state) {
  if (!state.decliningFactoryCount) return null;
  return {
    key: 'declining',
    tone: 'bad',
    title: `${state.decliningFactoryCount} fabrika pada nivo sledeceg poteza`,
    detail: 'Bez ulaganja XP-a gube radna mesta i profit.',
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

function populationAlert(state) {
  if (!(state.lastChange < 0)) return null;
  return {
    key: 'population',
    tone: 'warn',
    title: `Stanovnistvo opada (${formatPopulation(state.lastChange)} prethodni potez)`,
    detail: 'Ljudi se sele u gradove sa vise posla i boljom infrastrukturom.',
    action: { label: 'Stanovnistvo', tab: 'people' }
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
      detail: 'BDP po stanovniku je ispod 75% svetskog proseka, pa inzenjeri mogu otici u bogatije drzave.',
      action: { label: 'Obrazovanje', tab: 'education' }
    });
  }
  if (state.canManage && education.universityCount === 0 && state.cityCount > 0) {
    alerts.push({
      key: 'no-university',
      tone: 'info',
      title: 'Drzava nema univerzitet',
      detail: 'Inzenjeri sa univerziteta smanjuju broj potrebnih radnika, povecavaju profit i pojeftinjuju razvoj fabrika.',
      action: state.capital ? { label: 'Izgradi u glavnom gradu', cityId: state.capital.id } : null
    });
  }
  return alerts;
}

// Sta trazi paznju igraca na pregledu drzave, od najhitnijeg; prazna lista znaci da je drzava stabilna.
function buildStateAlerts(state, education) {
  const alerts = [
    state.isExile && state.canManage ? {
      key: 'exile',
      tone: 'bad',
      title: 'Drzava je u egzilu',
      detail: 'Nema teritoriju; ustankom moze povratiti gradove.',
      action: { label: 'Ustanak', tab: 'uprising' }
    } : null,
    decliningAlert(state),
    occupationAlert(state),
    unemploymentAlert(state),
    populationAlert(state),
    ...educationAlerts(state, education)
  ].filter(Boolean);
  return alerts.sort((left, right) => TONE_ORDER[left.tone] - TONE_ORDER[right.tone]);
}

export { buildStateAlerts };
