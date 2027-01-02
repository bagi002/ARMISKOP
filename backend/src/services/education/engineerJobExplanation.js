import {
  JOB_STAY_RULE,
  createJobBoard,
  currentAttraction,
  describeJobNote,
  findBestPlace,
  placeKeyOf
} from '../../../../shared/education/index.js';
import { loadCityEconomyContext } from '../../repositories/simulationCityEconomyContextRepository.js';
import { listSimulationCities, listSimulationFactories } from '../../repositories/simulationCityRepository.js';
import { listSimulationEngineers } from '../../repositories/simulationEngineerRepository.js';
import { buildMarketPlaces } from '../educationTurn/marketPlaces.js';
import { loadSciencePlaces } from '../science/sciencePlaces.js';

const APPOINTED = 'Na ovu funkciju ga je imenovala država; tržište rada ga dotle ne dira.';

// Poređenje sadašnjeg mjesta sa najboljim drugim slobodnim, istim računom kojim inženjer bira (REQ-SW-1596).
async function compareWithMarket(simulationId, engineer, context) {
  const taken = new Set([...context.postByEngineerId.keys(), ...context.diplomatByEngineerId.keys()]);
  const engineers = (await listSimulationEngineers(simulationId)).filter((entry) => !taken.has(entry.id));
  const cityById = new Map((await listSimulationCities(simulationId)).map((city) => [city.id, city]));
  const { map, governmentBonuses } = await loadCityEconomyContext(simulationId);
  const places = [
    ...buildMarketPlaces({ factories: await listSimulationFactories(simulationId), cityById, map, bonusMap: governmentBonuses }),
    ...await loadSciencePlaces(simulationId)
  ];
  const scopeOf = (stateId) => context.confederationOf.get(Number(stateId)) ?? Number(stateId);
  const board = createJobBoard(places, engineers, scopeOf);
  const current = currentAttraction(board, engineer);
  if (!current) return null;
  const best = findBestPlace(board, engineer, scopeOf(engineer.workStateId), placeKeyOf(engineer));
  return {
    earnings: Math.round(current.earnings),
    bestName: best?.place.name ?? null,
    bestPercent: best ? Math.round((best.score / current.score - 1) * 100) : null
  };
}

function describeMarket({ earnings, bestName, bestPercent }) {
  const now = `Sada njegov rad tu donosi državi oko ${earnings.toLocaleString('sr-RS')} EUR po potezu.`;
  if (bestName === null) return `${now} Drugog slobodnog mjesta nema.`;
  const other = bestPercent > 0 ? `mu vrijedi ${bestPercent}% više` : 'mu ne vrijedi više';
  return `${now} Najbolje drugo slobodno mjesto (${bestName}) ${other}. ${JOB_STAY_RULE}`;
}

// why: zašto radi baš tu i zašto je promijenio posao; now: kako stoji prema ostalim mjestima.
async function explainEngineerJob(simulationId, engineer, context) {
  if (context.postByEngineerId.has(engineer.id) || context.diplomatByEngineerId.has(engineer.id)) return { why: APPOINTED, now: null };
  const isWorking = placeKeyOf(engineer) !== null;
  const comparison = isWorking ? await compareWithMarket(simulationId, engineer, context) : null;
  return {
    why: describeJobNote(engineer.jobNote, { preference: engineer.preference, isWorking }),
    now: comparison ? describeMarket(comparison) : null
  };
}

export { explainEngineerJob };
