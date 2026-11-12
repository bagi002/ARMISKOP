import {
  isOccupationPenaltyApplied,
  resolveCityIncome,
  resolveNationalShare,
  resolveOccupiedCityIncome,
  splitDiasporaTax
} from '../../../shared/economy/index.js';
import { applyGovernmentIncome } from '../../../shared/government/index.js';
import { resolveCityOccupation } from './simulationCityOccupationModel.js';

// Prihod grada za drzavu koja ga drzi: kazna okupacije (REQ-SW-130) osim kada je vecina stanovnika
// nacionalnosti okupatora (REQ-SW-215), pa porez dijaspore vladama u egzilu (REQ-SW-217).
// Bonusi vlade drzave koja drzi grad (Poreznik, Industrijalac; REQ-SW-308) uvecavaju porez i prihod fabrika.
// context: { map, compositions: Map(cityId -> Map(nationalityStateId -> broj)), exileStateIds: Set,
//            governmentBonuses?: Map(stateId -> bonusi) }.
function resolveCityEconomy(city, factories = [], context = {}) {
  const occupation = resolveCityOccupation(context.map ?? null, city);
  const composition = context.compositions?.get(city.id) ?? null;
  const penaltyApplied = isOccupationPenaltyApplied(occupation.isOccupied, resolveNationalShare(composition, city.stateId));
  const bonuses = context.governmentBonuses?.get(Number(city.stateId)) ?? {};
  const base = applyGovernmentIncome(resolveCityIncome(city.population, factories), bonuses);
  const income = resolveOccupiedCityIncome(base, penaltyApplied);
  const split = splitDiasporaTax(income.taxIncome, composition, context.exileStateIds);
  return {
    occupation: { ...occupation, penaltyApplied },
    income: { ...income, taxIncome: split.hostTaxIncome, diasporaTax: split.diasporaTax },
    diaspora: split.shares
  };
}

// Drzave (ne konfederacije ni UN) bez ijedne celije na mapi su vlade u egzilu.
function resolveExileStateIds(stateIds, holders) {
  if (!holders) return new Set();
  const held = new Set(holders.map(Number));
  return new Set(stateIds.map(Number).filter((stateId) => !held.has(stateId)));
}

// Map(stateId -> broj celija koje drzava drzi, a zvanicno pripadaju drugoj drzavi).
function countUnrecognizedCells(map) {
  const counts = new Map();
  if (!map) return counts;
  map.holders.forEach((holder, local) => {
    if (holder === null || holder === undefined || Number(holder) === Number(map.officials[local])) return;
    counts.set(Number(holder), (counts.get(Number(holder)) ?? 0) + 1);
  });
  return counts;
}

export { countUnrecognizedCells, resolveCityEconomy, resolveExileStateIds };
