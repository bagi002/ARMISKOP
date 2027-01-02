import {
  formatEur,
  formatInfrastructure,
  formatMultiplier,
  formatPercent,
  formatPopulation,
  resolveFactoryTone,
  resolveUnemploymentTone
} from './cityEconomyUi.js';
import { formatSignedPopulation, resolveChangeTone } from './stateEconomyStatsUi.js';

function countFactoriesAtRisk(city) {
  return (city.factories ?? []).filter((factory) => resolveFactoryTone(factory) !== 'good').length;
}

// Traka kljucnih pokazatelja u zaglavlju grada (REQ-SW-214).
function buildCityKpis(city, budget) {
  const atRisk = countFactoriesAtRisk(city);
  const income = Number(city.projectedTaxIncome ?? 0) + Number(city.projectedFactoryIncome ?? 0) + Number(city.projectedDevelopmentIncome ?? 0);
  return [
    { key: 'budget', label: budget?.label ?? 'Budžet države', value: formatEur(budget?.amount ?? 0), tone: 'accent', hint: 'raspoloživo za ulaganja na ovoj kartici' },
    {
      key: 'population',
      label: 'Stanovnici',
      value: formatPopulation(city.population),
      hint: `${formatSignedPopulation(city.lastChange)} prethodni potez`,
      hintTone: resolveChangeTone(city.lastChange)
    },
    {
      key: 'unemployment',
      label: 'Nezaposlenost',
      value: formatPercent(city.unemploymentPercent),
      tone: resolveUnemploymentTone(city.unemploymentPercent),
      hint: `${formatPopulation(city.unemployed)} bez posla`
    },
    {
      key: 'infrastructure',
      label: 'Infrastruktura',
      value: formatInfrastructure(city.infrastructure),
      hint: `privlačnost ${formatMultiplier(city.infrastructureAttraction)}`
    },
    {
      key: 'income',
      label: 'Prihod / potez',
      value: formatEur(income),
      tone: city.isOccupied && !city.occupationPenaltyExempt ? 'negative' : '',
      hint: `porez ${formatEur(city.projectedTaxIncome)} · fabrike ${formatEur(city.projectedFactoryIncome)}`
        + (city.projectedDevelopmentIncome > 0 ? ` · razvojne kompanije ${formatEur(city.projectedDevelopmentIncome)}` : '')
        + (city.diasporaTaxIncome > 0 ? ` · vladama u egzilu ${formatEur(city.diasporaTaxIncome)}` : '')
    },
    {
      key: 'factories',
      label: 'Fabrike',
      value: String(city.factoryCount ?? 0),
      hint: atRisk > 0 ? `${atRisk} blizu pada nivoa` : `${formatPopulation(city.jobCapacity)} radnih mjesta`,
      hintTone: atRisk > 0 ? 'negative' : ''
    }
  ];
}

// Zaposleni i nezaposleni kao udeo stanovnistva, uz slobodna radna mesta.
function buildEmployment(city) {
  const population = Math.max(Number(city.population ?? 0), 0);
  const employed = Math.max(Number(city.employed ?? 0), 0);
  const unemployed = Math.max(Number(city.unemployed ?? 0), 0);
  const share = (value) => (population > 0 ? (value / population) * 100 : 0);
  return {
    employed,
    unemployed,
    employedPercent: share(employed),
    unemployedPercent: share(unemployed),
    vacancies: Math.max(Number(city.jobCapacity ?? 0) - employed, 0)
  };
}

// Tok stanovnistva u prethodnom potezu; migracija bez svetskog dela = selidba u drzavi i iseljavanje okupacije.
function buildPopulationFlow(city) {
  const world = Number(city.lastWorldMigration ?? 0);
  const internal = Number(city.lastMigration ?? 0) - world;
  const items = [
    { key: 'births', label: 'Rođeni', value: Number(city.lastBirths ?? 0) },
    { key: 'deaths', label: 'Umrli', value: -Number(city.lastDeaths ?? 0) },
    { key: 'internal', label: 'Migracija u državi / okupacija', value: internal },
    { key: 'world', label: 'Svjetska selidba', value: world }
  ];
  return {
    items: items.map((item) => ({ ...item, tone: resolveChangeTone(item.value), text: formatSignedPopulation(item.value) })),
    total: { value: Number(city.lastChange ?? 0), tone: resolveChangeTone(city.lastChange), text: formatSignedPopulation(city.lastChange) }
  };
}

export { buildCityKpis, buildEmployment, buildPopulationFlow, countFactoriesAtRisk };
