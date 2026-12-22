import { ORDER_LABELS } from '../../../shared/movement/index.js';

// Naređenja za izabrane jedinice (REQ-SW-351, REQ-SW-1361): ista dugmad, natpisi i objašnjenja na mapi i na stranici vojske.
const GROUND_ORDERS = ['move', 'attack', 'hold', 'join_battle', 'retreat', 'garrison', 'patrol'];
// Avijacija (REQ-SW-357): premjestanje u bazu i ukljucenje u bitku u dometu baze.
const AIR_ORDERS = ['rebase', 'join_battle'];

// Natpisi ekrana; ORDER_LABELS dijele i server i sacuvani tekstovi, pa ostaju kakvi jesu.
const SCREEN_LABELS = Object.freeze({ ...ORDER_LABELS, hold: 'Drži poziciju', join_battle: 'Pridruži se bici', retreat: 'Povlačenje' });

// Opis naredjenja na prelazu misem preko dugmeta.
const ORDER_HINTS = Object.freeze({
  move: 'Kreni: klikni ćeliju na mapi. Jedinica ide najkraćim putem po dozvoljenoj teritoriji, a kad stigne drži poziciju. Formacija šalje sve aktivne jedinice na istu ćeliju, a rezervni sastav u svoj grad najbliži cilju.',
  attack: 'Napadni: klikni neprijateljsku jedinicu (jedinica je prati), grad ili ćeliju. Na oko 30 km od neprijatelja nastaje bitka.',
  hold: 'Drži poziciju: jedinica odmah staje i ostaje gdje jeste. Cilj se ne bira.',
  join_battle: 'Pridruži se bici: klikni ikonu bitke. Jedinica ide do bitke; u krugu bitke ulazi automatski.',
  retreat: 'Povlačenje: klikni ćeliju. Jedinica u bici je odmah napušta i ide do te tačke; u povlačenju ne zauzima teritoriju.',
  garrison: 'Garnizon: klikni svoj grad. Jedinica ide u grad i ostaje u njemu; u bici u gradu ima veću odbranu.',
  patrol: 'Patrola: klikni prvu, pa drugu tačku. Jedinica ide naizmjenično između njih (P1 i P2 na mapi).',
  rebase: 'Premjesti u bazu: klikni svoj grad ili vazduhoplovnu bazu. Avijacija se premješta na kraju poteza.'
});

const AIR_ORDER_HINTS = Object.freeze({
  join_battle: 'Uključi u bitku: klikni bitku u dometu baze (plavi krug). Ulazi odmah; inače automatski u potezu ako je bitka u dometu.'
});

const AIR_ORDER_LABELS = Object.freeze({ join_battle: 'Uključi u bitku' });

// Mjesovita formacija (REQ-SW-1001): kopnena naredjenja vaze za kopnene jedinice, a rebaziranje za njenu avijaciju.
const MIXED_REBASE_LABEL = 'Rebaziraj avijaciju';
const MIXED_REBASE_HINT = 'Rebaziraj avijaciju: klikni svoj grad ili vazduhoplovnu bazu. Avijacija formacije se premješta na kraju poteza; kopnene jedinice ostaju na svom naređenju.';

function resolveOrderTypes({ reserveOnly, airborneOnly, hasAir }) {
  if (reserveOnly) return [airborneOnly ? 'rebase' : 'garrison'];
  if (airborneOnly) return AIR_ORDERS;
  return hasAir ? [...GROUND_ORDERS, 'rebase'] : GROUND_ORDERS;
}

// Rezervni sastav (REQ-SW-501): samo premjestanje u svoj grad, duplo sporije; na mapi ostaje u polazištu do dolaska.
const RESERVE_ORDER_LABEL = 'Premjesti u grad';
const RESERVE_ORDER_HINT = 'Premjesti u grad: klikni svoj grad ili mjesto blizu njega (ide u najbliži svoj grad). Rezervni sastav ide duplo sporije; dok putuje prikazuje se u gradu/ćeliji polaska, a na cilju kad stigne.';

// Spisak dugmadi za izbor: { type, label, hint } prema rodu i sastavu jedinica.
function listUnitOrders({ isReserveOnly = false, isAirOnly = false, hasAir = false }) {
  const airborneOnly = Boolean(isAirOnly);
  const isMixed = !airborneOnly && Boolean(hasAir);
  const mixedRebase = (type) => isMixed && type === 'rebase';
  return resolveOrderTypes({ reserveOnly: isReserveOnly, airborneOnly, hasAir: isMixed }).map((type) => ({
    type,
    hint: (isReserveOnly && RESERVE_ORDER_HINT) || (mixedRebase(type) && MIXED_REBASE_HINT) || (airborneOnly && AIR_ORDER_HINTS[type]) || ORDER_HINTS[type],
    label: (isReserveOnly && RESERVE_ORDER_LABEL) || (mixedRebase(type) && MIXED_REBASE_LABEL) || (airborneOnly && AIR_ORDER_LABELS[type]) || SCREEN_LABELS[type]
  }));
}

// Važeće naređenje jedinice sa brojem poteza do cilja.
function describeUnitOrder(node) {
  const { order } = node;
  if (!order) return 'Bez naređenja';
  const label = SCREEN_LABELS[order.type] ?? order.type;
  const steps = Math.max(0, (order.path?.length ?? 1) - 1);
  if (!steps || !node.speed) return label;
  return `${label} · cilj za ~${Math.ceil((steps - (node.progress ?? 0)) / node.speed)} pot.`;
}

const isOnTheWay = (node) => (node?.order?.path?.length ?? 0) > 1;

// Naređenja izabranih jedinica u jednoj rečenici, da se vidi šta je izdato (REQ-SW-1361).
function describeSelectionOrders(nodes) {
  if (nodes.length === 1) return `Naređenje: ${describeUnitOrder(nodes[0])}`;
  const moving = nodes.filter(isOnTheWay).length;
  return moving ? `Na putu: ${moving} od ${nodes.length} jedinica.` : 'Nijedna jedinica nije na putu.';
}

export { describeSelectionOrders, describeUnitOrder, isOnTheWay, listUnitOrders };
