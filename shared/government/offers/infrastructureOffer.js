import { INFRASTRUCTURE_DECAY_RATE } from '../../economy/infrastructurePolicy.js';
import { DEATH_RATE_PER_TURN, WORLD_POPULATION_GROWTH_RATE, resolveBirthWeight } from '../../economy/populationPolicy.js';
import { pointsCost } from '../infrastructurePlannerMath.js';
import { cityProduct } from './industryOffer.js';
import { buildOffer } from './offerCurve.js';
import { VALUE_RATES } from './valueRates.js';

// Ponuda ministra infrastrukture (REQ-SW-1523): novi stanovnici puta prihod koji donosi stanovnik, sa stvarnim brojem
// slobodnih radnih mjesta. Nema najvišeg nivoa: svaki sljedeći košta više, pa isplativost sama zaustavlja ulaganje.
const LEVEL_STEP = 10;
const LEVEL_STEPS = 12;

// Koliko prihoda donosi još jedan stanovnik: porez uvijek, a dobit fabrike samo ako za njega ima posla.
function incomePerResident(cities) {
  let gain = 0;
  let people = 0;
  cities.filter((city) => !city.isOccupied).forEach((city) => {
    const extra = Math.max(100, city.population * 0.02);
    gain += cityProduct({ ...city, population: city.population + extra }) - cityProduct(city);
    people += extra;
  });
  return people > 0 ? Math.max(0, gain / people) : 0;
}

// Promjena privlačnosti grada za rođene kad nivo pređe sa from na to.
function weightChange(city, from, to) {
  return resolveBirthWeight({ ...city, infrastructure: to }) - resolveBirthWeight({ ...city, infrastructure: from });
}

function cityProjects(city, cycleTurns) {
  const level = city.infrastructure;
  const lost = level * INFRASTRUCTURE_DECAY_RATE * (city.infrastructureDecayFactor ?? 1) * cycleTurns;
  const keep = lost > 0
    ? [{ cost: pointsCost({ ...city, infrastructure: level - lost }, lost), change: weightChange(city, level - lost, level), what: 'čuvanje gradova' }] : [];
  const raise = Array.from({ length: LEVEL_STEPS }, (_, index) => level + index * LEVEL_STEP).map((from) => {
    const change = weightChange(city, from, from + LEVEL_STEP);
    return { cost: pointsCost({ ...city, infrastructure: from }, LEVEL_STEP), change, gain: change, what: 'uređenje gradova' };
  });
  return [...keep, ...raise];
}

// cities: gradovi države sa infrastrukturom i fabrikama; worldCities: svi gradovi svijeta (dijele iste rođene).
// Projekti se broje redom: što država ima veći dio rođenih, novi grad ih više uzima njenim drugim gradovima.
function planInfrastructureOffer({ cities = [], worldCities = [], discount, cycleTurns, budget }) {
  const open = cities.filter((city) => !city.isOccupied);
  const projects = open.flatMap((city) => cityProjects(city, cycleTurns)).filter((project) => project.cost > 0 && project.change > 0)
    .sort((left, right) => right.change / right.cost - left.change / left.cost);
  const lost = projects.reduce((sum, project) => sum + (project.gain === undefined ? project.change : 0), 0);
  const ownIds = new Set(open.map((city) => city.id));
  const births = worldCities.reduce((sum, city) => sum + city.population, 0) * (DEATH_RATE_PER_TURN + WORLD_POPULATION_GROWTH_RATE);
  const residentValue = (incomePerResident(cities) * VALUE_RATES.birthCertainty) / (discount + DEATH_RATE_PER_TURN);
  const others = worldCities.filter((city) => !ownIds.has(city.id)).reduce((sum, city) => sum + resolveBirthWeight(city), 0);
  let own = Math.max(0, open.reduce((sum, city) => sum + resolveBirthWeight(city), 0) - lost);
  const shareOf = (weight) => weight / Math.max(1e-9, weight + others);
  const steps = [];
  let total = 0;
  for (const { change, ...project } of projects) {
    const born = births * (shareOf(own + change) - shareOf(own));
    steps.push({ ...project, value: (born * residentValue) / (discount + INFRASTRUCTURE_DECAY_RATE) });
    own += change;
    total += project.cost;
    if (total > budget) break;
  }
  return buildOffer(steps);
}

export { incomePerResident, planInfrastructureOffer };
