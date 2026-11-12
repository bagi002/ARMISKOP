// Naredjenja jedinica (REQ-SW-347). Cilj: cell (celija), groupId (jedinica), cityId, battleId ili
// cells (dvije tacke patrole). Avijacija ima "Premjesti u bazu" (grad ili vazduhoplovna baza) i
// "Pridruzi se bici" kao ukljucenje u bitku u dometu baze (REQ-SW-357).
const ORDER_TYPES = Object.freeze(['move', 'attack', 'hold', 'join_battle', 'retreat', 'garrison', 'patrol', 'rebase']);

const ORDER_LABELS = Object.freeze({
  move: 'Kreni',
  attack: 'Napadni',
  hold: 'Drzi poziciju',
  join_battle: 'Pridruzi se bici',
  retreat: 'Povlacenje',
  garrison: 'Garnizon',
  patrol: 'Patrola',
  rebase: 'Premjesti u bazu'
});

function isMovingOrder(order) {
  return Boolean(order) && order.type !== 'hold' && order.type !== 'rebase';
}

// Jedinica u povlacenju (dobrovoljnom ili prinudnom) ne zauzima teritoriju i ne ulazi u bitke (REQ-SW-356).
function isRetreatOrder(order) {
  return order?.type === 'retreat';
}

export { ORDER_LABELS, ORDER_TYPES, isMovingOrder, isRetreatOrder };
