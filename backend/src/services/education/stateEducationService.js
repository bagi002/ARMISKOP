import {
  ENGINEER_SKILL_KEYS,
  KNOWLEDGE_DRAIN_THRESHOLD,
  MIGRATION_GDP_THRESHOLD,
  isBrainDrainRisk,
  isKnowledgeDrainRisk,
  sumKnowledge,
  resolveUniversityUpkeep,
  placeKeyOf
} from '../../../../shared/education/index.js';
import { isCityOccupied } from '../../models/simulationCityOccupationModel.js';
import { scaleByBonus } from '../../../../shared/government/index.js';
import { bonusesOf, loadSimulationGovernmentBonuses } from '../../repositories/simulationGovernmentBonusRepository.js';
import { listSimulationCities } from '../../repositories/simulationCityRepository.js';
import { listEducationTurns } from '../../repositories/simulationEducationStatsRepository.js';
import { listSimulationEngineers } from '../../repositories/simulationEngineerRepository.js';
import { findSimulationMap } from '../../repositories/simulationMapRepository.js';
import { listSimulationUniversities } from '../../repositories/simulationUniversityRepository.js';
import { buildMigrationStates } from '../educationTurn/educationTurnService.js';
import { buildEngineerPlacement } from './engineerPlacementService.js';
import { loadStateKnowledge } from './knowledgeIndexService.js';

const HISTORY_TURNS = 12;

// Indeks znanja drzave (zbir clanica za konfederaciju), svetski prosek, rang i prag odliva (REQ-SW-261).
async function buildStateKnowledge(simulationId, ownerIds) {
  const { byState, worldAverage, rankedCount } = await loadStateKnowledge(simulationId);
  const total = sumKnowledge(ownerIds.map((id) => byState.get(id)).filter(Boolean));
  return {
    ...total,
    worldAverage,
    ratio: worldAverage === null ? null : total.index / worldAverage,
    threshold: worldAverage === null ? null : worldAverage * KNOWLEDGE_DRAIN_THRESHOLD,
    rank: ownerIds.length === 1 ? byState.get(ownerIds[0])?.rank ?? null : null,
    rankedCount,
    isRisk: worldAverage !== null && isKnowledgeDrainRisk(total.index, worldAverage)
  };
}

// Kartica "Obrazovanje" na stranici drzave: univerziteti, inzenjeri po vestini, odliv i priliv,
// BDP prema pragu od 75% svetskog proseka i indeks znanja prema pragu od 50%. ownerIds: drzava ili clanice konfederacije;
// payerIds: ciji se troskovi odrzavanja prikazuju (za konfederaciju i ona sama, REQ-SW-737).
async function buildStateEducation(simulationId, ownerIds, turnIncomes, turnNumber, payerIds = ownerIds) {
  const owners = new Set(ownerIds);
  const payers = new Set(payerIds);
  const map = await findSimulationMap(simulationId);
  const cities = await listSimulationCities(simulationId);
  const cityById = new Map(cities.map((city) => [city.id, city]));
  const universities = (await listSimulationUniversities(simulationId)).filter((university) => owners.has(university.stateId));
  const allEngineers = await listSimulationEngineers(simulationId);
  const engineers = allEngineers.filter((engineer) => owners.has(engineer.workStateId));
  const { states, worldGdpPerCapita } = buildMigrationStates(turnIncomes, cities, new Map());
  const own = states.filter((state) => owners.has(state.id));
  const population = own.reduce((sum, state) => sum + state.population, 0);
  const gdpPerCapita = population > 0 ? own.reduce((sum, state) => sum + state.turnIncome, 0) / population : null;
  const history = (await listEducationTurns(simulationId, turnNumber - HISTORY_TURNS + 1)).filter((row) => owners.has(row.stateId));
  const operating = universities.filter((university) => {
    const city = cityById.get(university.cityId);
    return city && !isCityOccupied(map, city);
  });
  const governmentBonuses = await loadSimulationGovernmentBonuses(simulationId);
  const upkeepOf = (university) => scaleByBonus(
    resolveUniversityUpkeep(university.level), bonusesOf(governmentBonuses, university.upkeepStateId), 'universityUpkeep'
  );

  return {
    universityCount: universities.length,
    closedUniversityCount: universities.length - operating.length,
    upkeepPerTurn: operating.filter((university) => payers.has(university.upkeepStateId)).reduce((sum, university) => sum + upkeepOf(university), 0),
    engineerCount: engineers.length,
    employedCount: engineers.filter((engineer) => placeKeyOf(engineer) !== null).length,
    foreignCount: engineers.filter((engineer) => engineer.homeStateId !== engineer.workStateId).length,
    abroadCount: allEngineers.filter((engineer) => owners.has(engineer.homeStateId) && !owners.has(engineer.workStateId)).length,
    bySkill: Object.fromEntries(ENGINEER_SKILL_KEYS.map((key) => [key, engineers.filter((engineer) => engineer.skill === key).length])),
    placement: await buildEngineerPlacement({ simulationId, ownerIds, engineers: allEngineers, cities, map }),
    history: groupHistory(history),
    knowledge: await buildStateKnowledge(simulationId, ownerIds),
    gdp: {
      gdpPerCapita,
      worldGdpPerCapita,
      threshold: worldGdpPerCapita === null ? null : worldGdpPerCapita * MIGRATION_GDP_THRESHOLD,
      isRisk: isBrainDrainRisk(gdpPerCapita, worldGdpPerCapita)
    }
  };
}

function groupHistory(rows) {
  const byTurn = new Map();
  rows.forEach((row) => {
    const entry = byTurn.get(row.turnNumber) ?? { turnNumber: row.turnNumber, graduates: 0, retirements: 0, emigrants: 0, immigrants: 0, upkeep: 0 };
    entry.graduates += row.graduates;
    entry.retirements += row.retirements;
    entry.emigrants += row.emigrants;
    entry.immigrants += row.immigrants;
    entry.upkeep += row.upkeep;
    byTurn.set(row.turnNumber, entry);
  });
  return [...byTurn.values()];
}

export { buildStateEducation };
