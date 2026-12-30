import { resolveQuickReserveLabel } from './armyQuickTransferUi.js';
import { resolveTransferBlockReason } from './armyReadinessUi.js';
import { isAtModernizationEnd } from './weaponModernizationCostUi.js';

// Meni reda i detalj oruzja koriste iste zabrane i iste ciljne stackove.
function buildWeaponActions(stack, callbacks, busy = false, reserveGroupId = null) {
  const target = stack.actionStack ?? stack;
  const level = Number(stack.modernizationLevel ?? 0);
  const transferBlock = resolveTransferBlockReason(stack);
  const reserve = resolveQuickReserveLabel(stack, reserveGroupId);
  const actions = [
    { key: 'transfer', label: 'Prebaci u drugu grupu', icon: '⇄', description: 'Premjesti komade unutar ove vojske', reason: transferBlock, handler: callbacks.onTransfer },
    { key: 'reserve', label: 'Pošalji u Rezervu', icon: 'R', description: reserve.description, reason: reserve.disabledReason, handler: callbacks.onSendToReserve, target: stack },
    { key: 'army', label: 'Prebaci u drugu vojsku', icon: '➜', description: 'Izaberi vojsku i ciljnu grupu', reason: transferBlock, handler: callbacks.onArmyTransfer },
    { key: 'modernize', label: `Modernizuj (${level}/3)`, icon: '⬆', description: 'Cijena i efekat prikazuju se prije potvrde', reason: level >= 3 ? 'Dostignut je najviši nivo modernizacije.' : isAtModernizationEnd(stack) ? 'Naoružanje je na maksimumu svoje kategorije.' : '', handler: callbacks.onModernize },
    { key: 'retire', label: 'Povuci / prodaj', icon: '✕', description: 'Izaberi povlačenje ili prodaju i pregledaj posljedicu', tone: 'is-danger', handler: callbacks.onRetire }
  ];
  return actions.map((action) => ({ ...action,
    disabledReason: busy ? 'Radnja je u toku.' : action.reason || (!action.handler ? 'Akcija nije dostupna.' : ''),
    onClick: () => action.handler?.(action.target ?? target)
  }));
}

export { buildWeaponActions };
