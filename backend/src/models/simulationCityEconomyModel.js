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
// context: { map, compositions: Map(cityId -> Map(nationalityId -> broj)), nationalityByState: Map(stateId -> id),
//            exilesByNationality: Map(nationalityId -> [stateId]), jurisdictionOf?: Map(exileId -> stateId),
//            governmentBonuses?: Map(stateId -> bonusi) }.
function resolveCityEconomy(city, factories = [], context = {}) {
  const occupation = resolveCityOccupation(context.map ?? null, city);
  const composition = context.compositions?.get(city.id) ?? null;
  const penaltyApplied = isOccupationPenaltyApplied(occupation.isOccupied, resolveNationalShare(composition, context.nationalityByState?.get(Number(city.stateId))));
  const bonuses = context.governmentBonuses?.get(Number(city.stateId)) ?? {};
  const base = applyGovernmentIncome(resolveCityIncome(city.population, factories), bonuses);
  const income = resolveOccupiedCityIncome(base, penaltyApplied);
  const split = splitDiasporaTax(income.taxIncome, composition, context.exilesByNationality, context.jurisdictionOf
    ? { cityStateId: Number(city.stateId), jurisdictionOf: context.jurisdictionOf }
    : null);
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

// Map(nationalityId -> vlade u egzilu te titularne nacionalnosti).
function groupExilesByNationality(exileStateIds, nationalityByState) {
  const groups = new Map();
  [...exileStateIds].sort((left, right) => left - right).forEach((stateId) => {
    const nationalityId = nationalityByState.get(stateId);
    if (nationalityId === undefined) return;
    groups.set(nationalityId, [...(groups.get(nationalityId) ?? []), stateId]);
  });
  return groups;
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

export { countUnrecognizedCells, groupExilesByNationality, resolveCityEconomy, resolveExileStateIds };
