import { listUnitOrders } from './mapUnitOrdersUi.js';

// Raspored naredbi u panelu jedinice (REQ-SW-1436): glavne su velike i imaju prečicu, ostale su ispod, a naredba
// koja sada nije moguća ostaje na svom mjestu zaključana i kaže zašto.
const PRIMARY_ORDERS = Object.freeze({ ground: ['move', 'attack', 'garrison'], air: ['rebase', 'join_battle'] });
const ORDER_SHORTCUTS = Object.freeze({ move: 'k', attack: 'n', garrison: 'g', rebase: 'g' });
const ORDER_SYMBOLS = Object.freeze({ move: 'kreni', attack: 'napadni', garrison: 'garnizon', rebase: 'baza', join_battle: 'ubitku' });

const LOCKS = Object.freeze({
  forced: 'Prinudno povlačenje: naredba se ne može mijenjati dok jedinica ne stigne.',
  reserve: 'Rezervni sastav ide samo u svoj grad.',
  peace: 'Država nije u ratu i nema uočene gerile koju bi jedinica napala.',
  battle: 'Nema bitke u vidokrugu kojoj se jedinica može pridružiti.',
  idle: 'Izabrane jedinice nemaju naređenje.'
});

// Šta izbor sada može: prinudno povlačenje, postoji li neprijatelj, bitka i naređenje koje se može otkazati.
function resolveOrderContext({ nodes, highlightIds, commandable, battles = [] }) {
  const armies = new Set(commandable.map((node) => node.armyId));
  const members = nodes.filter((node) => node.type === 'unit' && highlightIds.has(node.id) && armies.has(node.armyId));
  const ownStates = new Set(commandable.map((node) => node.stateId));
  return {
    isForced: members.length > 0 && members.every((node) => node.order?.forced),
    hasAttackTarget: commandable.some((node) => node.hasEnemies !== false)
      || nodes.some((node) => node.isGuerrilla && !ownStates.has(node.stateId)),
    hasBattle: battles.length > 0,
    hasOrder: members.some((node) => node.order)
  };
}

function resolveLock(type, units) {
  if (units.isForced) return LOCKS.forced;
  if (units.isReserveOnly && !['garrison', 'rebase'].includes(type)) return LOCKS.reserve;
  if (type === 'attack' && units.hasAttackTarget === false) return LOCKS.peace;
  if (type === 'join_battle' && units.hasBattle === false) return LOCKS.battle;
  return null;
}

// { primary, secondary }: { type, label, hint, symbol, shortcut, lock }.
function arrangeUnitOrders(units) {
  const available = listUnitOrders(units);
  const everything = units.isReserveOnly ? listUnitOrders({ ...units, isReserveOnly: false }) : available;
  const own = new Map([...everything, ...available].map((order) => [order.type, order]));
  const primaryTypes = PRIMARY_ORDERS[units.isAirOnly ? 'air' : 'ground'];
  const describe = (type) => ({ ...own.get(type), symbol: ORDER_SYMBOLS[type] ?? null, shortcut: null, lock: resolveLock(type, units) });
  return {
    primary: primaryTypes.filter((type) => own.has(type)).map((type) => ({ ...describe(type), shortcut: ORDER_SHORTCUTS[type] ?? null })),
    secondary: available.filter(({ type }) => !primaryTypes.includes(type)).map(({ type }) => describe(type)),
    cancelLock: (units.isForced && LOCKS.forced) || (units.hasOrder === false && LOCKS.idle) || null
  };
}

export { LOCKS, ORDER_SHORTCUTS, arrangeUnitOrders, resolveOrderContext };
