import { isMovingOrder } from './unitOrders.js';

// Premjestanje rezervnog sastava (REQ-SW-501): jedinica u rezervnom sastavu ide samo u svoj grad
// (kopnena "Garnizon", avijacija "Premjesti u bazu"), duplo sporije i nevidljivo na mapi dok ne stigne.
// Kada se zatrazi aktivacija (faza leaving), jedinica je ponovo vidljiva.
const RESERVE_SPEED_FACTOR = 0.5;
const RESERVE_ORDER_TYPES = Object.freeze(['garrison', 'rebase']);

function isReserveZone(zone) {
  return zone?.zone === 'formation';
}

function resolveReserveSpeedFactor(zone) {
  return isReserveZone(zone) ? RESERVE_SPEED_FACTOR : 1;
}

function isHiddenReserveTransit(zone, order, cell) {
  if (!isReserveZone(zone) || zone.phase === 'leaving' || !isMovingOrder(order)) return false;
  if (order.unitTarget === null || order.unitTarget === undefined) return false;
  return Number(cell) !== Number(order.unitTarget);
}

export { RESERVE_ORDER_TYPES, RESERVE_SPEED_FACTOR, isHiddenReserveTransit, isReserveZone, resolveReserveSpeedFactor };
