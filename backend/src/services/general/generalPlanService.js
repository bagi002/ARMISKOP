import {
  GENERAL_RUN_ORDER, activeUnits, buildBudgetRequest, describeBranchBalance, explainHierarchy, explainRefill, hasSectorDeficit, planBranches, planBuy, planModernize, planMoveFight, planRecruit, planRefill,
  planReorganize, planReserveMoves, planRetire, applyForcePlan, assignMobilizationCities
} from '../../../../shared/military/index.js';
import { adaptGuerrillaRecruit, findMandateOption, generalPost } from '../../../../shared/government/index.js';
import { resolveUnitTypeLabel } from '../../../../shared/weapons/unitFormationPolicy.js';
import { cachedInPhase } from '../../repositories/cache/phaseCache.js';
import { applyReformState } from '../defense/armyOrganizationService.js';
import { loadPlanningWeaponRoom } from '../exile/guerrillaWeaponRoom.js';
import { listPostMandateRows } from '../../repositories/government/mandateRepository.js';
import { loadGeneralWorld } from '../../repositories/general/generalWorldRepository.js';
import { loadGeneralArmy } from '../../repositories/general/generalArmyRepository.js';
import { loadArmyBudgetSummary } from '../armyBudget/armyBudgetReadService.js';
import { loadSecessionPreparation } from '../confederation/secessionPreparationService.js';
import { loadBestOffers } from './generalMarketService.js';
import { resolveReferencePrices } from './generalReferencePrices.js';

// Planovi generala (REQ-SW-391..399): isti planeri za pregled "sta bih uradio" i za obracun.
// Regrutacija cita ponude da plan sastava (REQ-SW-498) bude isti kao pri kupovini.
const NEEDS_OFFERS = new Set(['general.buy', 'general.modernize', 'general.retire', 'general.recruit']);
const NEEDS_WORLD = new Set(['general.moveFight', 'general.reserveMoves', 'general.reorganize']);
// Kupovina i regrutacija citaju svijet za mirnodopsku snagu (REQ-SW-463), ali rade i bez mape.
const USES_WORLD = new Set([...NEEDS_WORLD, 'general.buy', 'general.recruit']);

async function loadGeneralOptions(stateId, armyId) {
  const post = generalPost(armyId);
  const rows = await listPostMandateRows(stateId, post);
  const byKey = new Map(rows.map((row) => [row.optionKey, row]));
  const options = {};
  for (const key of GENERAL_RUN_ORDER) {
    const stored = byKey.get(key);
    if (stored) {
      options[key] = { enabled: stored.enabled, params: stored.params };
      continue;
    }
    const option = findMandateOption(key);
    options[key] = { enabled: false, params: option ? option.defaultParams() : {} };
  }
  return options;
}

// Parametri rasta iz viska novca (REQ-SW-518) su opcije kupovine; bez kupovine nema ni rasta.
function resolveGrowth(options) {
  const buy = options?.['general.buy'];
  return buy?.enabled ? buy.params : null;
}

// Svjez kontekst; offers i world se ucitavaju samo kada trebaju. growth: parametri kupovine ili null.
async function loadGeneralContext(simulationId, armyId, stateId, { offers = false, world = true, growth = null } = {}) {
  const worldData = world ? await loadGeneralWorld(simulationId, armyId) : null;
  const engaged = worldData
    ? new Map(worldData.armyUnits.filter((unit) => unit.engagedBattleId).map((unit) => [unit.id, unit.engagedBattleId]))
    : null;
  // Priprema republike za nezavisnost (REQ-SW-896): jaci garnizoni uz granicu sa KF i u kljucnim gradovima.
  const preparation = worldData ? await loadSecessionPreparation(simulationId, stateId) : null;
  if (preparation) worldData.secessionPrep = { level: preparation.level, hostileIds: preparation.hostileIds };
  const army = await loadGeneralArmy(simulationId, armyId, engaged);
  const budget = await loadArmyBudgetSummary(armyId);
  army.spendable = Number(budget?.spendable ?? 0);
  army.referencePrices = resolveReferencePrices();
  if (offers) {
    army.offers = await cachedInPhase(`generalOffers:${simulationId}:${stateId}`, () => loadBestOffers(simulationId, stateId));
  }
  // Clanica KF planira samo dozvoljeno naoruzanje (REQ-SW-756), a gerila samo puske (REQ-SW-764).
  Object.assign(army, await loadPlanningWeaponRoom(simulationId, stateId));
  // Reforma vojske: organizacija po dobu i čekanje sa novim jedinicama (REQ-SW-1532, REQ-SW-1533).
  await applyReformState(army, { simulationId, stateId, armyId });
  applyForcePlan(army, worldData, { growth: growth && { ...growth, obligations: Number(budget?.obligations?.total ?? 0) } });
  return { world: worldData, army, budget };
}

// Trka u naoruzanju (REQ-SW-503): mjere u kojima drzava zaostaje i plan rodova koji ih sustize.
function raceNotes(army) {
  const balance = describeBranchBalance(army.branchPoints);
  const period = army.organization ? [`Organizacija vojske: ${army.organization.label}.`] : [];
  return [...(balance ? [balance] : []), ...period, ...forceNotes(army)];
}

function forceNotes(army) {
  const plan = army.forceUnits?.length ? `; plan novih jedinica: ${army.forceUnits.map((type) => resolveUnitTypeLabel(type) ?? type).join(', ')}` : '';
  const lead = army.forceGrowth ? [`Rast iz viška novca: vojska raste i iznad cilja susjeda${plan}.`]
    : army.forceLead ? [`Vodstvo: višak novca vojske - cilj je biti najjači u susjedstvu${plan}.`] : [];
  if (!army.forceRaceLag) return lead;
  return [...lead, `Trka u naoružanju - zaostajemo (imamo/cilj): ${army.forceRaceLag}${plan}.`];
}

function wrap(actions, skipped = []) {
  return { actions, skipped, notes: [] };
}

// Mirnodopski raspored generala je ukljucen (REQ-SW-469); reorganizacija tada grupise po garnizonima (Issue #232).
function isPeaceGarrisonEnabled(options) {
  const moveFight = options['general.moveFight'];
  return Boolean(moveFight?.enabled) && moveFight.params?.peaceBorderWatch !== false;
}

function planOption(key, context, params) {
  const { world, army } = context;
  if (world && context.peaceGarrisons !== undefined) world.peaceGarrisons = context.peaceGarrisons;
  if (NEEDS_WORLD.has(key) && !world) return { actions: [], skipped: ['Simulacija nema mapu.'], notes: [] };
  switch (key) {
    case 'general.retire': {
      const plan = planRetire(army, params);
      return { actions: plan.actions, skipped: plan.skipped ?? [], notes: [] };
    }
    case 'general.refill': {
      const actions = planRefill(army, params);
      return wrap(actions, actions.length ? [] : explainRefill(army, params));
    }
    case 'general.recruit': {
      const plan = planRecruit(army, army.guerrilla ? adaptGuerrillaRecruit(params) : params);
      // Grad mobilizacije nove jedinice (REQ-SW-943).
      const actions = army.guerrilla ? plan.actions : assignMobilizationCities(world, plan.actions, { defenseFactor: context.defenseFactor });
      return { ...plan, actions, notes: raceNotes(army) };
    }
    // Vidove izvrsava enforceArmyBranches prije opcija; ovdje su samo u pregledu plana.
    case 'general.reorganize': {
      const actions = [...planBranches(army), ...planReorganize(army, world, params)];
      return wrap(actions, explainHierarchy(army, world, params, actions));
    }
    case 'general.modernize':
      if (army.guerrilla && !activeUnits(army).length) return wrap([], ['Gerila još nema jedinicu: novac ide na puške, ne na modernizaciju.']);
      return { ...planModernize(army, params), notes: [] };
    case 'general.buy': return { ...planBuy(army, params), notes: raceNotes(army) };
    case 'general.reserveMoves': {
      world.sectorDeficit = hasSectorDeficit(world, context.defenseFactor ?? 1.2);
      const plan = planReserveMoves(army, world, params);
      return { actions: plan.actions, skipped: [], notes: plan.notes };
    }
    case 'general.moveFight': {
      const plan = planMoveFight(world, params);
      return { actions: plan.actions, skipped: [], notes: plan.notes, sectors: plan.sectors };
    }
    default: return wrap([]);
  }
}

async function buildGeneralPreview(simulationId, armyId, stateId) {
  const options = await loadGeneralOptions(stateId, armyId);
  const context = await loadGeneralContext(simulationId, armyId, stateId, { offers: true, growth: resolveGrowth(options) });
  context.defenseFactor = options['general.moveFight'].params.defenseFactor;
  context.army.buyEnabled = options['general.buy'].enabled;
  context.peaceGarrisons = isPeaceGarrisonEnabled(options);
  const plans = {};
  for (const key of GENERAL_RUN_ORDER) plans[key] = planOption(key, context, options[key].params);
  const budgetRequest = context.world ? buildBudgetRequest(context.army, context.world, context.budget?.obligations) : null;
  return { options, plans, budgetRequest, budget: context.budget, world: context.world };
}

export {
  NEEDS_OFFERS, NEEDS_WORLD, USES_WORLD, buildGeneralPreview, isPeaceGarrisonEnabled, loadGeneralContext, loadGeneralOptions, planOption,
  resolveGrowth
};
