import { BUDGET_KEYS } from '../../../../shared/economy/index.js';
import {
  SECESSION_PREPARATION, assessSecessionReadiness, resolvePreparationLevel
} from '../../../../shared/confederation/index.js';
import { findConfederationMembership } from '../../repositories/cabinet/cabinetLookupRepository.js';
import { cachedInPhase } from '../../repositories/cache/phaseCache.js';
import { listPlayerStateIds } from '../../repositories/confederation/secessionCoalitionRepository.js';
import { findLastReintegrationTurn } from '../../repositories/confederation/secessionOpportunityRepository.js';
import {
  PREPARATION_KIND, countPreparationTurns, listOtherMemberIds, preparationKey
} from '../../repositories/confederation/secessionPreparationRepository.js';
import { applyDiplomacyEvent, loadRelationLookup } from '../../repositories/diplomacy/relationRepository.js';
import { loadFinanceState } from '../finance/financeContext.js';

// Priprema AI republike za nezavisnost (Issue #378, REQ-SW-896). Republika koju vodi igrac se ne dira (REQ-SW-899).

// { level, turns, confederationId, hostileIds } za AI republiku koja se priprema, inace null.
function loadSecessionPreparation(simulationId, stateId) {
  return cachedInPhase(`secessionPreparation:${simulationId}:${stateId}`, async () => {
    const membership = await findConfederationMembership(simulationId, stateId);
    if (!membership) return null;
    if ((await listPlayerStateIds(simulationId)).has(Number(stateId))) return null;
    const { confederationId } = membership;
    const relation = (await loadRelationLookup(simulationId))(stateId, confederationId);
    const returnedTurn = await findLastReintegrationTurn(simulationId, confederationId, stateId);
    const turns = await countPreparationTurns(simulationId, confederationId, stateId, returnedTurn);
    const level = resolvePreparationLevel({ independenceDesire: membership.independenceDesire, relation, turnsPrepared: turns });
    if (!level) return null;
    const hostileIds = [confederationId, ...await listOtherMemberIds(simulationId, confederationId, stateId)];
    return { level, turns, confederationId, hostileIds };
  });
}

// Finansijska rezerva u prihodima poteza: kase iznad obaveza sljedeceg poteza prema ocekivanom prihodu.
async function loadReserveTurns(simulationId, stateId) {
  const finance = await loadFinanceState(simulationId, stateId);
  if (!finance || !(finance.expectedIncome > 0)) return 0;
  const balance = BUDGET_KEYS.reduce((sum, key) => sum + (Number(finance.balances[key]) || 0), 0);
  const mandatory = BUDGET_KEYS.reduce((sum, key) => sum + Math.max(0, Number(finance.mandatoryNext[key]) || 0), 0);
  return Math.max(0, balance - mandatory) / finance.expectedIncome;
}

/**
 * Plan pripreme za handler foreign.confederation. coalition: { republicPoints, federalPoints } kada republika
 * odlucuje o proglasenju (declaring). Vraca { action, waiting, readiness }: action zapisuje potez pripreme,
 * waiting je true dok spremnost nije dovoljna (proglasenje se odlaze), null kada republika ne priprema.
 */
async function planSecessionPreparation(world, membership, { declaring = false, coalition = null } = {}) {
  if (!membership) return null;
  const preparation = await loadSecessionPreparation(world.simulationId, world.stateId);
  if (!preparation) return null;
  const readiness = declaring && coalition
    ? assessSecessionReadiness({
      republicPoints: coalition.republicPoints,
      federalPoints: coalition.federalPoints,
      reserveTurns: await loadReserveTurns(world.simulationId, world.stateId),
      turnsPrepared: preparation.turns
    })
    : null;
  const waiting = Boolean(readiness) && !readiness.ready;
  const detail = readiness?.reason ?? `jacina ${Math.round(preparation.level * 100)}%, potez ${preparation.turns + 1}/${SECESSION_PREPARATION.maxTurns}`;
  return {
    action: {
      action: 'secession_preparation', confederationId: preparation.confederationId, confederationName: membership.name,
      level: preparation.level, reason: `Priprema za nezavisnost: ${detail}`
    },
    waiting,
    readiness
  };
}

// Jedan potez pripreme po republici i potezu (idempotentno).
async function executeSecessionPreparation(simulationId, world, action, turnNumber) {
  await applyDiplomacyEvent(simulationId, {
    stateAId: Number(world.stateId), stateBId: null, kind: PREPARATION_KIND,
    note: `Priprema za nezavisnost (${Math.round(action.level * 100)}%)`,
    refKey: preparationKey(action.confederationId, world.stateId, turnNumber), turn: turnNumber
  });
}

export { executeSecessionPreparation, loadSecessionPreparation, planSecessionPreparation };
