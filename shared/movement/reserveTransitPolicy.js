import { isMovingOrder } from './unitOrders.js';

// Premjestanje rezervnog sastava (REQ-SW-501): jedinica u rezervnom sastavu ide samo u svoj grad
// (kopnena "Garnizon", avijacija "Premjesti u bazu"), duplo sporije. Dok je na putu prikazuje se
// u gradu/celiji polaska (originCell), ne nestaje s mape; po dolasku ili aktivaciji (leaving) na stvarnoj celiji.
const RESERVE_SPEED_FACTOR = 0.5;
const RESERVE_ORDER_TYPES = Object.freeze(['garrison', 'rebase']);

function isReserveZone(zone) {
  return zone?.zone === 'formation';
}

function resolveReserveSpeedFactor(zone) {
  return isReserveZone(zone) ? RESERVE_SPEED_FACTOR : 1;
}

// True dok rezervna jedinica jos nije na cilju (pokretno naredjenje).
function isReserveTransitAway(zone, order, cell) {
  if (!isReserveZone(zone) || zone.phase === 'leaving' || !isMovingOrder(order)) return false;
  if (order.unitTarget === null || order.unitTarget === undefined) return false;
  return Number(cell) !== Number(order.unitTarget);
}

// Celija za prikaz na mapi: polaziste dok traje premjestaj, inace stvarna celija.
function resolveReserveDisplayCell(zone, order, cell) {
  const current = Number(cell);
  if (!Number.isInteger(current)) return null;
  if (!isReserveTransitAway(zone, order, current)) return current;
  const origin = Number(order?.originCell);
  return Number.isInteger(origin) ? origin : current;
}

// Zadrzano ime: ranije je znacilo "sakrij"; sada samo "jos nije na cilju" (za testove / kompatibilnost).
function isHiddenReserveTransit(zone, order, cell) {
  return isReserveTransitAway(zone, order, cell);
}

export {
  RESERVE_ORDER_TYPES,
  RESERVE_SPEED_FACTOR,
  isHiddenReserveTransit,
  isReserveTransitAway,
  isReserveZone,
  resolveReserveDisplayCell,
  resolveReserveSpeedFactor
};
