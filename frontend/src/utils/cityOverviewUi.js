import { formatEur, resolveFactoryTone } from './cityEconomyUi.js';
import { countLabel } from '../../../shared/turnTasks/turnTaskPolicy.js';
import { describeGraduateRate } from './educationUi.js';
import { NEW_ITEM } from '../hooks/useCityPageSelection.js';

// Pregled grada (REQ-SW-1582): šta grad donosi, šta ne valja i šta se može uraditi sada. Bez mreže i iscrtavanja.
function buildCityIncome(city) {
  const rows = [
    { key: 'tax', label: 'Porez', value: formatEur(city.projectedTaxIncome ?? 0) },
    { key: 'factories', label: 'Fabrike', value: formatEur(city.projectedFactoryIncome ?? 0) }
  ];
  if ((city.developmentCompanies ?? []).length > 0) {
    rows.push({ key: 'development', label: 'Razvojne kompanije', value: formatEur(city.projectedDevelopmentIncome ?? 0) });
  }
  if (city.diasporaTaxIncome > 0) rows.push({ key: 'exile', label: 'Vladama u egzilu', value: formatEur(city.diasporaTaxIncome) });
  return {
    total: formatEur(Number(city.projectedTaxIncome ?? 0) + Number(city.projectedFactoryIncome ?? 0) + Number(city.projectedDevelopmentIncome ?? 0)),
    isReduced: Boolean(city.isOccupied && !city.occupationPenaltyExempt),
    rows
  };
}

function buildUniversityOutcome(universities) {
  const open = universities.filter((university) => !university.isClosed);
  if (universities.length === 0) return null;
  return {
    graduates: describeGraduateRate(open.reduce((sum, university) => sum + university.expectedGraduates, 0)),
    upkeep: open.reduce((sum, university) => sum + university.upkeep, 0)
  };
}

const describeFactoryCount = (count) => countLabel(count, ['fabrika', 'fabrike', 'fabrika']);
const openFactory = (factory) => ({ tab: 'economy', params: { factory: factory.id }, label: 'Otvori fabriku' });

function buildCityProblems(city, universities) {
  const factories = city.factories ?? [];
  const problems = [];
  const dropping = factories.filter((factory) => factory.dropsNextTurn);
  dropping.forEach((factory) => problems.push({ key: `drop-${factory.id}`, title: factory.name, text: 'Pada nivo sljedećeg poteza', action: openFactory(factory) }));
  const near = factories.filter((factory) => !factory.dropsNextTurn && resolveFactoryTone(factory) !== 'good');
  if (near.length > 0) {
    problems.push({ key: 'near', title: near.length === 1 ? near[0].name : describeFactoryCount(near.length), text: 'Blizu pada nivoa', action: openFactory(near[0]) });
  }
  const understaffed = factories.filter((factory) => Number(factory.workers) < Number(factory.capacity));
  if (understaffed.length > 0) {
    problems.push({
      key: 'staff', title: understaffed.length === 1 ? understaffed[0].name : describeFactoryCount(understaffed.length),
      text: 'Fale radnici, pa profit nije pun', action: openFactory(understaffed[0])
    });
  }
  if (Number(city.unemployed) > 0 && Number(city.jobCapacity) <= Number(city.employed)) {
    problems.push({
      key: 'jobs', title: factories.length === 0 ? 'Grad nema fabriku' : 'Nema slobodnih radnih mjesta',
      text: 'Nezaposleni nemaju gdje da rade', action: { tab: 'economy', params: { factory: NEW_ITEM }, label: 'Otvori gradnju fabrike' }
    });
  }
  if (universities.some((university) => university.isClosed)) {
    problems.push({ key: 'closed', title: 'Univerzitet je zatvoren', text: 'Dok traje okupacija nema diplomaca', action: { tab: 'science', label: 'Otvori nauku' } });
  }
  return problems;
}

function buildCityActions({ city, universities, costs, universityCosts, hasBirthScheme }) {
  const factories = city.factories ?? [];
  const actions = [];
  if (factories.length > 0) actions.push({ key: 'factories', tab: 'economy', label: 'Upravljaj fabrikama' });
  actions.push({
    key: 'build-factory', tab: 'economy', params: { factory: NEW_ITEM },
    label: factories.length > 0 ? 'Nova fabrika' : 'Otvori gradnju fabrike',
    cost: costs?.factoryBuildCost === undefined ? null : formatEur(costs.factoryBuildCost)
  });
  if (universities.length > 0) actions.push({ key: 'universities', tab: 'science', label: 'Upravljaj univerzitetima' });
  if (universityCosts?.canBuild) {
    actions.push({ key: 'build-university', tab: 'science', params: { university: NEW_ITEM }, label: 'Novi univerzitet', cost: formatEur(universityCosts.buildCost) });
  } else if (universities.length === 0) {
    actions.push({ key: 'universities', tab: 'science', label: 'Otvori univerzitete' });
  }
  actions.push({ key: 'infrastructure', tab: 'population', label: 'Uloži u infrastrukturu' });
  if (hasBirthScheme) actions.push({ key: 'birth', tab: 'population', label: 'Uloži u udio rođenih' });
  return actions;
}

export { buildCityActions, buildCityIncome, buildCityProblems, buildUniversityOutcome };
