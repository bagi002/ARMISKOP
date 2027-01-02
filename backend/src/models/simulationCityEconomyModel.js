import {
  isOccupationPenaltyApplied,
  resolveDevelopmentCompanyIncome,
  resolveCityIncome,
  resolveNationalShare,
  resolveOccupiedCityIncome,
  splitDiasporaTax,
  withFactoryAutomation
} from '../../../shared/economy/index.js';
import { applyGovernmentIncome } from '../../../shared/government/index.js';
import { resolveCityOccupation } from './simulationCityOccupationModel.js';
import { resolveComputingIncomeMultiplier } from './developmentComputingModel.js';

// Razvojne kompanije grada (REQ-SW-1634): u okupiranom gradu ne rade, bez obzira na naciju stanovnika.
function developmentIncomeOf(city, occupation, context) {
  if (occupation.isOccupied) return 0;
  const computing = resolveComputingIncomeMultiplier(Number(city.stateId), context);
  return (context.developmentCompanies?.get(city.id) ?? [])
    .reduce((sum, company) => sum + resolveDevelopmentCompanyIncome(company, computing), 0);
}

// Prihod grada za drzavu koja ga drzi: kazna okupacije (REQ-SW-130) osim kada je vecina stanovnika
// nacionalnosti okupatora (REQ-SW-215), pa porez dijaspore vladama u egzilu (REQ-SW-217).
// Bonusi vlade drzave koja drzi grad (Poreznik, Industrijalac; REQ-SW-308) uvecavaju porez i prihod fabrika.
// context: { map, compositions: Map(cityId -> Map(nationalityId -> broj)), nationalityByState: Map(stateId -> id),
//            exilesByNationality: Map(nationalityId -> [stateId]), jurisdictionOf?: Map(exileId -> stateId),
//            governmentBonuses?: Map(stateId -> bonusi), developmentCompanies?: Map(cityId -> [kompanije sa inženjerima]) }.
function resolveCityEconomy(city, factories = [], context = {}) {
  const occupation = resolveCityOccupation(context.map ?? null, city);
  const composition = context.compositions?.get(city.id) ?? null;
  const penaltyApplied = isOccupationPenaltyApplied(occupation.isOccupied, resolveNationalShare(composition, context.nationalityByState?.get(Number(city.stateId))));
  const bonuses = context.governmentBonuses?.get(Number(city.stateId)) ?? {};
  // Automatizacija iz razvojnih kompanija grada (REQ-SW-1721); u okupiranom gradu kompanije ne rade.
  const equipped = occupation.isOccupied ? factories : withFactoryAutomation(factories, context.developmentCompanies?.get(city.id));
  const base = applyGovernmentIncome(resolveCityIncome(city.population, equipped), bonuses);
  const income = resolveOccupiedCityIncome(base, penaltyApplied);
  const split = splitDiasporaTax(income.taxIncome, composition, context.exilesByNationality, context.jurisdictionOf
    ? { cityStateId: Number(city.stateId), jurisdictionOf: context.jurisdictionOf }
    : null);
  return {
    occupation: { ...occupation, penaltyApplied },
    income: {
      ...income, taxIncome: split.hostTaxIncome, diasporaTax: split.diasporaTax,
      developmentIncome: developmentIncomeOf(city, occupation, context)
    },
    diaspora: split.shares,
    factories: equipped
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
