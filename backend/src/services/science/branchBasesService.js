// Osnovice grana jednog vlasnika tehnologije (REQ-SW-1699) iz stanja partije i knjige rashoda.
import { resolveFactoryBuildCost } from '../../../../shared/economy/factoryPolicy.js';
import { STATE_EXPENSE } from '../../../../shared/economy/stateExpensePolicy.js';
import { SPENDING_WINDOW_TURNS, resolveBranchBases } from '../../../../shared/science/branchBases.js';
import { all } from '../../config/database.js';
import { listDevelopmentCompanies } from '../../repositories/developmentCompanyRepository.js';
import { findSimulationTurnNumber, listSimulationFactories } from '../../repositories/simulationCityRepository.js';

const ARMY = [STATE_EXPENSE.ARMY_UPKEEP, STATE_EXPENSE.WEAPON_MODERNIZATION];

// Prosjek po potezu iz posljednjih poteza knjige rashoda svih država koje dijele tehnologiju.
async function loadLedger(simulationId, ownerId, ownerOf, turnNumber) {
  const from = Math.max(0, turnNumber - SPENDING_WINDOW_TURNS);
  const categories = [STATE_EXPENSE.INFRASTRUCTURE_INVESTMENT, ...ARMY];
  const rows = await all(
    `SELECT state_id, category, SUM(amount) AS amount FROM simulation_state_turn_expenses
     WHERE simulation_id = ? AND turn_number >= ? AND turn_number < ? AND category IN (${categories.map(() => '?').join(', ')})
     GROUP BY state_id, category;`,
    [simulationId, from, turnNumber, ...categories]
  );
  const turns = Math.max(1, turnNumber - from);
  const total = (keys) => rows.filter((row) => keys.includes(row.category) && ownerOf(row.state_id) === ownerId)
    .reduce((sum, row) => sum + Number(row.amount), 0) / turns;
  return { infrastructure: total([STATE_EXPENSE.INFRASTRUCTURE_INVESTMENT]), army: total(ARMY), from, turns };
}

// Nove fabrike izgrađene u istom prozoru (knjiga ih ne odvaja od ulaganja u XP).
function buildSpendingPerTurn(factoriesByCity, { from, turns }) {
  let spent = 0;
  factoriesByCity.forEach((factories) => {
    [...factories].sort((left, right) => left.builtTurn - right.builtTurn || left.id - right.id).forEach((factory, index) => {
      if (factory.builtTurn > from) spent += resolveFactoryBuildCost(index);
    });
  });
  return spent / turns;
}

// cities: neokupirani gradovi vlasnika; effects: njegovi sadašnji učinci (ledger sadrži već sniženi trošak).
async function loadOwnerBases({ simulationId, ownerId, ownerOf, cities, centers, effects }) {
  const ids = new Set(cities.map((city) => city.id));
  const factoriesByCity = new Map(cities.map((city) => [city.id, []]));
  (await listSimulationFactories(simulationId)).forEach((factory) => factoriesByCity.get(factory.cityId)?.push(factory));
  const ledger = await loadLedger(simulationId, ownerId, ownerOf, await findSimulationTurnNumber(simulationId));
  return resolveBranchBases({
    cities: cities.map((city) => ({ population: city.population, factories: factoriesByCity.get(city.id) })),
    companies: (await listDevelopmentCompanies(simulationId)).filter((company) => ids.has(company.cityId)),
    centers: centers.filter((center) => ids.has(center.cityId)),
    // Knjiga sadrži cijene sa već ostvarenom tehnologijom, pa se vraćaju na cijene bez nje.
    constructionPerTurn: ledger.infrastructure / effects.constructionCostFactor + buildSpendingPerTurn(factoriesByCity, ledger),
    armyPerTurn: ledger.army / effects.armyCostFactor
  });
}

export { loadOwnerBases };
