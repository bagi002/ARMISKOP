// Osnovice grana (REQ-SW-1699): na koji se iznos po potezu sljedeći nivo odnosi, računato bez same tehnologije.
// Isti račun koriste premijerov izbor grane, ekran Nauka i alat za vrijednost grana.
import { resolveDevelopmentCompanyIncome, DEVELOPMENT_COMPANY_XP_POINT_COST } from '../economy/developmentCompanyPolicy.js';
import { resolveCityIncome } from '../economy/employmentPolicy.js';
import { FACTORY_XP_DECAY_RATE, FACTORY_XP_POINT_COST } from '../economy/factoryPolicy.js';
import { DEATH_RATE_PER_TURN } from '../economy/populationPolicy.js';
import { SCIENCE_CENTER_XP_DECAY_RATE, SCIENCE_CENTER_XP_POINT_COST } from './scienceCenterPolicy.js';

// Koliko poteza se računa prihod spašenog stanovnika (dvije karijere: spašeni stanovnik živi dugo).
const MEDICINE_VALUE_TURNS = 80;
// Prozor iz knjige rashoda i gradnji za prosjek po potezu.
const SPENDING_WINDOW_TURNS = 12;

const sum = (list, read) => (list ?? []).reduce((total, item) => total + (Number(read(item)) || 0), 0);

// cities: [{ population, factories }] (neokupirani gradovi vlasnika); companies: razvojne kompanije sa inženjerima;
// centers: [{ xp }]; constructionPerTurn: infrastruktura i nove fabrike; armyPerTurn: održavanje i modernizacija.
function resolveBranchBases({ cities = [], companies = [], centers = [], constructionPerTurn = 0, armyPerTurn = 0 } = {}) {
  let industry = 0;
  let cityIncome = 0;
  let factoryXp = 0;
  cities.forEach((city) => {
    const factories = (city.factories ?? []).map((factory) => ({ ...factory, technologyFactor: 1 }));
    const income = resolveCityIncome(city.population, factories);
    industry += income.factoryIncome;
    cityIncome += income.taxIncome + income.factoryIncome;
    factoryXp += sum(factories, (factory) => factory.xp);
  });
  const computing = sum(companies, (company) => resolveDevelopmentCompanyIncome(company, 1));
  const energy = FACTORY_XP_DECAY_RATE * (factoryXp * FACTORY_XP_POINT_COST + sum(companies, (company) => company.xp) * DEVELOPMENT_COMPANY_XP_POINT_COST)
    + SCIENCE_CENTER_XP_DECAY_RATE * sum(centers, (center) => center.xp) * SCIENCE_CENTER_XP_POINT_COST;
  return {
    industry,
    computing,
    construction: Math.max(0, constructionPerTurn),
    energy,
    medicine: DEATH_RATE_PER_TURN * MEDICINE_VALUE_TURNS * (cityIncome + computing),
    military: Math.max(0, armyPerTurn)
  };
}

export { MEDICINE_VALUE_TURNS, SPENDING_WINDOW_TURNS, resolveBranchBases };
