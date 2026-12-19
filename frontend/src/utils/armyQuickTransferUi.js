import { resolveTransferBlockReason } from './armyReadinessUi.js';
import { resolveAvailableTargetGroups } from './armyWeaponTransferUi.js';

const RECENT_TARGET_LIMIT = 3;

// Dijelovi reda koji mogu u Rezervu: sve osim onoga sto je vec u grupi Rezerva (REQ-SW-484).
function resolveReserveTransferPlan(stack, reserveGroupId) {
  const reserveId = Number(reserveGroupId);
  const sources = stack?.isHoldingAggregated && Array.isArray(stack.sourceStacks)
    ? stack.sourceStacks
    : [{ id: stack?.id, groupId: stack?.groupId, quantity: stack?.quantity }];
  return sources
    .filter((source) => Number(source.groupId) !== reserveId && Number(source.quantity ?? 0) > 0)
    .map((source) => ({ stackId: Number(source.id), quantity: Number(source.quantity) }));
}

// Stanje dugmeta "U Rezervu": kolicina koja bi presla i razlog zabrane.
function resolveReserveSendState(stack, reserveGroupId) {
  if (!reserveGroupId) return { quantity: 0, disabledReason: 'Vojska nema grupu Rezerva.' };
  const blockReason = resolveTransferBlockReason(stack);
  if (blockReason) return { quantity: 0, disabledReason: blockReason };
  const quantity = resolveReserveTransferPlan(stack, reserveGroupId).reduce((sum, chunk) => sum + chunk.quantity, 0);
  return { quantity, disabledReason: quantity > 0 ? '' : 'Naoružanje je već u Rezervi.' };
}

// Opis i razlog zabrane akcije "Posalji u Rezervu" u bocnom panelu.
function resolveQuickReserveLabel(stack, reserveGroupId) {
  const state = resolveReserveSendState(stack, reserveGroupId);
  return { ...state, description: `Cijela količina (${state.quantity.toLocaleString('sr-RS')} kom) ide u grupu Rezerva` };
}

// Grupe na koje se red tabele smije pustiti prevlacenjem; prazno kada je naoruzanje u prelazu.
function resolveStackDropTargetIds(groups, stack) {
  if (!stack || resolveTransferBlockReason(stack)) return new Set();
  return new Set(resolveAvailableTargetGroups(groups ?? [], stack).map((group) => Number(group.id)));
}

function recentTargetsKey(armyId) {
  return `armiskop.army.${armyId}.recentTransferTargets`;
}

// Poslednji ciljevi premjestanja u ovoj vojsci; pamte se do zatvaranja kartice pregledaca.
function readRecentTargetIds(armyId) {
  try {
    const parsed = JSON.parse(globalThis.sessionStorage?.getItem(recentTargetsKey(armyId)) ?? '[]');
    return Array.isArray(parsed) ? parsed.map(Number).filter((id) => Number.isInteger(id) && id > 0) : [];
  } catch (_error) {
    return [];
  }
}

function rememberRecentTargetId(armyId, groupId) {
  const targetId = Number(groupId);
  if (!Number.isInteger(targetId) || targetId <= 0) return;
  const next = [targetId, ...readRecentTargetIds(armyId).filter((id) => id !== targetId)].slice(0, RECENT_TARGET_LIMIT);
  try {
    globalThis.sessionStorage?.setItem(recentTargetsKey(armyId), JSON.stringify(next));
  } catch (_error) {
    // Bez skladista pregledaca precice poslednjih ciljeva jednostavno izostaju.
  }
}

export {
  readRecentTargetIds,
  rememberRecentTargetId,
  resolveQuickReserveLabel,
  resolveReserveSendState,
  resolveReserveTransferPlan,
  resolveStackDropTargetIds
};
