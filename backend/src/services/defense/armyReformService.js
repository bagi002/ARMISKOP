import { TURNS_PER_YEAR, planArmyReform, planObsolete, planObsoleteSales, resolveFormationGaps } from '../../../../shared/military/index.js';
import { cachedInPhase } from '../../repositories/cache/phaseCache.js';
import { findMemberRules } from '../../repositories/confederation/confederationRulesRepository.js';
import { listBuyerArmies } from '../../repositories/defense/armyReformRepository.js';
import { loadGeneralArmy } from '../../repositories/general/generalArmyRepository.js';
import { loadGeneralWorld } from '../../repositories/general/generalWorldRepository.js';
import { loadBudgetDecision } from '../../repositories/premier/budgetDecisionRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationArmyReserveRepository.js';
import { loadArmyBudgetSummary } from '../armyBudget/armyBudgetReadService.js';
import { loadPlanningWeaponRoom } from '../exile/guerrillaWeaponRoom.js';
import { loadBestOffers } from '../general/generalMarketService.js';
import { resolveReferencePrices } from '../general/generalReferencePrices.js';
import { loadExpectedMilitaryIncome } from './defenseBudgetInput.js';

// Reforma vojske ministra odbrane (REQ-SW-1532, REQ-SW-1534): rasformiranje slabih jedinica i prodaja zastarjelog.
// Kupac je država sa kojom odnos nije loš.
const MIN_BUYER_RELATION = 0;

const offersOf = (simulationId, stateId) => cachedInPhase(`generalOffers:${simulationId}:${stateId}`, () => loadBestOffers(simulationId, stateId));

function pointPriceOf(offers) {
  const prices = Object.values(offers).filter((offer) => offer.points > 0).map((offer) => offer.price / offer.points);
  return prices.length ? prices.reduce((sum, value) => sum + value, 0) / prices.length : 0;
}

// Novac vojske za godinu dana: stanje i očekivani priliv poslije obaveza.
function yearlyMoney(budget, militaryIncome) {
  const perTurn = (militaryIncome * (budget?.percent ?? 0)) / 100 - Number(budget?.obligations?.total ?? 0);
  return Math.max(0, Number(budget?.spendable ?? 0) + perTurn * TURNS_PER_YEAR);
}

async function loadBuyers(world, categories) {
  const buyers = [];
  for (const entry of await listBuyerArmies(world.simulationId, world.stateId)) {
    const relation = world.relationOf(world.stateId, entry.stateId);
    if (relation < MIN_BUYER_RELATION || world.enemies.has(entry.stateId)) continue;
    const army = { ...(await loadGeneralArmy(world.simulationId, entry.armyId)), ...(await loadPlanningWeaponRoom(world.simulationId, entry.stateId)) };
    if (army.guerrilla) continue;
    const gaps = resolveFormationGaps(army);
    if (!categories.some((category) => gaps[category] > 0)) continue;
    const budget = await loadArmyBudgetSummary(entry.armyId);
    buyers.push({ ...entry, relation, gaps, spendable: Number(budget?.spendable ?? 0), offers: await offersOf(world.simulationId, entry.stateId) });
  }
  return buyers.sort((left, right) => right.relation - left.relation || left.stateId - right.stateId);
}

async function planSales(world, army, params) {
  const surplus = new Map(planObsolete(army, { retireObsolete: true, obsoletePercent: params.obsoletePercent }, new Set()).map((entry) => [entry.stackId, entry.quantity]));
  if (!surplus.size) return [];
  const stacks = army.stacks.filter((stack) => surplus.has(stack.id))
    .map((stack) => ({ ...stack, quantity: surplus.get(stack.id), unitPoints: stack.currentPoints }));
  return planObsoleteSales({ stacks, buyers: await loadBuyers(world, [...new Set(stacks.map((stack) => stack.category))]) });
}

function reformNotes(name, { cost, money, isShort, excess, isHeld }) {
  return [
    `${name}: popuna svih jedinica košta ${eur(cost)}, a vojska za godinu dana poslije obaveza ima ${eur(money)}${isShort ? '.' : ', pa se jedinice mogu popuniti.'}`,
    ...(excess > 0 ? [`${name}: premijer odobrava ${Math.round(excess).toLocaleString('sr-RS')} vojnih poena manje od sadašnje snage.`] : []),
    ...(isHeld ? [`${name}: nove jedinice se sada ne prave.`] : [])
  ];
}

function eur(value) {
  return `${Math.round(Number(value) || 0).toLocaleString('sr-RS')} EUR`;
}

// Razlog zbog kojeg se reforma ne pokreće, ili null.
async function resolveReformDenial(world) {
  if (world.enemies.size > 0) return 'Država je u ratu: vojska se ne reformiše.';
  if (world.warPlan?.targetId) return 'Rat je u pripremi: vojska se ne reformiše.';
  if (!world.armies.length) return 'Država nema vojsku.';
  if (await findMemberRules(world.simulationId, world.stateId)) return 'Formacije članice uređuju pravila konfederacije.';
  return null;
}

// { actions: [{ kind: 'disband' | 'sell', armyId, reason }], skipped, notes, reformTurns } za sve vojske države.
async function planDefenseReform(world, params) {
  const denial = await resolveReformDenial(world);
  // Rat prekida reformu: generali odmah ponovo prave nove jedinice.
  if (denial) return { actions: [], skipped: [denial], notes: [], reformTurns: world.armies.map(({ armyId }) => ({ armyId, turnNumber: null })) };
  const militaryIncome = await loadExpectedMilitaryIncome(world.simulationId, world.stateId);
  const approved = (await loadBudgetDecision(world.stateId))?.defense ?? null;
  const excess = approved ? Math.max(0, (world.armyPoints.get(world.stateId) ?? 0) - approved.strength) : 0;
  const turnNumber = await findSimulationTurnNumber(world.simulationId);
  const actions = [];
  const notes = [];
  const reformTurns = [];
  for (const { armyId, name } of world.armies) {
    const generalWorld = await loadGeneralWorld(world.simulationId, armyId);
    const army = { ...(await loadGeneralArmy(world.simulationId, armyId)), ...(await loadPlanningWeaponRoom(world.simulationId, world.stateId)) };
    if (!generalWorld || army.guerrilla) continue;
    army.offers = await offersOf(world.simulationId, world.stateId);
    army.referencePrices = resolveReferencePrices();
    const money = yearlyMoney(await loadArmyBudgetSummary(armyId), militaryIncome);
    if (params.disband) {
      const reform = planArmyReform({
        army, world: generalWorld, money, slack: excess / world.armies.length, pointPrice: pointPriceOf(army.offers)
      });
      actions.push(...reform.actions.map((action) => ({ ...action, armyId })));
      // Nove jedinice čekaju popunu postojećih, ili novac koji premijer odobri za jaču vojsku.
      const isHeld = !reform.canGrow && (reform.isShort || approved?.grows === false);
      if (isHeld) reformTurns.push({ armyId, turnNumber });
      notes.push(...reformNotes(name, { ...reform, money, excess, isHeld }));
    }
    if (params.sellObsolete) actions.push(...(await planSales(world, army, params)).map((action) => ({ ...action, armyId })));
  }
  return { actions, skipped: [], notes, reformTurns };
}

export { planDefenseReform };
