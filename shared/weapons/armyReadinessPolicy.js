import { ARMY_ZONE } from './armyReserveGroups.js';

// Odrzavanje vojske, rezerva i rezervni sastav (REQ-SW-266, REQ-SW-267, REQ-SW-268).
// Stopa je udeo tekuce cene komada koji se placa po potezu.
const ARMY_UPKEEP_RATE_PER_TURN = 0.025;
const RESERVE_UPKEEP_DIVISOR = 5;
const FORMATION_UPKEEP_DIVISOR = 3;
// Dodatna istrosenost po mesecu: rezerva stari 50% brze, rezervni sastav 10% brze.
const RESERVE_EXTRA_WEAR_PER_MONTH = 0.5;
const FORMATION_EXTRA_WEAR_PER_MONTH = 0.1;
const RESERVE_TRANSIT_TURNS = Object.freeze({ to_reserve: 1, to_active: 2, to_formation: 2 });
const FORMATION_TRANSITION_TURNS = 2;

const ARMY_READINESS = Object.freeze({
  ACTIVE: 'active',
  RESERVE: 'reserve',
  FORMATION: 'formation',
  TO_RESERVE: 'to_reserve',
  TO_ACTIVE: 'to_active',
  TO_FORMATION: 'to_formation',
  FORMATION_ENTERING: 'formation_entering',
  FORMATION_LEAVING: 'formation_leaving'
});

const READINESS_LABELS = Object.freeze({
  active: 'Aktivno',
  reserve: 'Rezerva',
  formation: 'Rezervni sastav',
  to_reserve: 'Ide u rezervu',
  to_active: 'Izlazi iz rezerve',
  to_formation: 'Ide u rezervni sastav',
  formation_entering: 'Jedinica ulazi u rezervni sastav',
  formation_leaving: 'Jedinica se aktivira'
});

const TRANSIT_KIND_BY_ZONE = Object.freeze({
  [ARMY_ZONE.RESERVE]: ARMY_READINESS.TO_RESERVE,
  [ARMY_ZONE.ACTIVE]: ARMY_READINESS.TO_ACTIVE,
  [ARMY_ZONE.FORMATION]: ARMY_READINESS.TO_FORMATION
});

function isTransitKind(kind) {
  return Object.prototype.hasOwnProperty.call(RESERVE_TRANSIT_TURNS, kind);
}

// Sve sto nije stabilno aktivno, rezerva ili rezervni sastav je prelaz.
function isTransitionReadiness(readiness) {
  return isTransitKind(readiness)
    || readiness === ARMY_READINESS.FORMATION_ENTERING
    || readiness === ARMY_READINESS.FORMATION_LEAVING;
}

function normalizeZone(zone) {
  if (zone === true) return { zone: ARMY_ZONE.RESERVE, phase: null };
  if (!zone || zone === false) return { zone: ARMY_ZONE.ACTIVE, phase: null };
  return typeof zone === 'string' ? { zone, phase: null } : zone;
}

// groupZone: { zone, phase } iz resolveGroupZones (ili true/false za rezervu).
function resolveStackReadiness(groupZone, transitKind) {
  if (isTransitKind(transitKind)) return transitKind;
  const { zone, phase } = normalizeZone(groupZone);
  if (zone === ARMY_ZONE.RESERVE) return ARMY_READINESS.RESERVE;
  if (zone === ARMY_ZONE.FORMATION) {
    if (phase === 'entering') return ARMY_READINESS.FORMATION_ENTERING;
    if (phase === 'leaving') return ARMY_READINESS.FORMATION_LEAVING;
    return ARMY_READINESS.FORMATION;
  }
  return ARMY_READINESS.ACTIVE;
}

// Naoruzanje u prelazu se odrzava kao aktivno.
function resolveUpkeepRate(readiness) {
  if (readiness === ARMY_READINESS.RESERVE) return ARMY_UPKEEP_RATE_PER_TURN / RESERVE_UPKEEP_DIVISOR;
  if (readiness === ARMY_READINESS.FORMATION) return ARMY_UPKEEP_RATE_PER_TURN / FORMATION_UPKEEP_DIVISOR;
  return ARMY_UPKEEP_RATE_PER_TURN;
}

function resolveStackUpkeep(stack, readiness) {
  const price = Math.max(0, Number(stack.price) || 0);
  const quantity = Math.max(0, Number(stack.quantity) || 0);
  return price * quantity * resolveUpkeepRate(readiness);
}

function resolveExtraWearMonths(readiness, elapsedMonths) {
  const months = Math.max(0, Number(elapsedMonths) || 0);
  if (readiness === ARMY_READINESS.RESERVE) return months * RESERVE_EXTRA_WEAR_PER_MONTH;
  if (readiness === ARMY_READINESS.FORMATION) return months * FORMATION_EXTRA_WEAR_PER_MONTH;
  return 0;
}

function resolveReserveExtraWearMonths(elapsedMonths) {
  return resolveExtraWearMonths(ARMY_READINESS.RESERVE, elapsedMonths);
}

// Premestanje izmedju zona (aktivno, rezerva, rezervni sastav) nije trenutno; ista zona ne trazi prelaz.
function resolveReserveTransit(sourceZone, targetZone, currentTurn) {
  const source = normalizeZone(sourceZone).zone;
  const target = normalizeZone(targetZone).zone;
  if (source === target) return null;
  const kind = TRANSIT_KIND_BY_ZONE[target];
  return { kind, readyTurn: Math.max(0, Number(currentTurn) || 0) + RESERVE_TRANSIT_TURNS[kind] };
}

function createReadinessBucket() {
  return { quantity: 0, value: 0, upkeep: 0 };
}

// stacks: [{ price, quantity, readiness }]; costFactor: vojna tehnika (REQ-SW-1698).
function summarizeArmyUpkeep(stacks, costFactor = 1) {
  const buckets = {
    active: createReadinessBucket(),
    reserve: createReadinessBucket(),
    formation: createReadinessBucket(),
    transit: createReadinessBucket()
  };
  for (const stack of stacks) {
    const readiness = stack.readiness ?? ARMY_READINESS.ACTIVE;
    const bucket = isTransitionReadiness(readiness) ? buckets.transit : buckets[readiness] ?? buckets.active;
    const quantity = Math.max(0, Number(stack.quantity) || 0);
    bucket.quantity += quantity;
    bucket.value += Math.max(0, Number(stack.price) || 0) * quantity;
    bucket.upkeep += resolveStackUpkeep(stack, readiness) * costFactor;
  }
  const perTurn = Object.values(buckets).reduce((sum, bucket) => sum + bucket.upkeep, 0);
  return { perTurn, ...buckets };
}

export {
  ARMY_READINESS,
  ARMY_UPKEEP_RATE_PER_TURN,
  FORMATION_EXTRA_WEAR_PER_MONTH,
  FORMATION_TRANSITION_TURNS,
  FORMATION_UPKEEP_DIVISOR,
  READINESS_LABELS,
  RESERVE_EXTRA_WEAR_PER_MONTH,
  RESERVE_TRANSIT_TURNS,
  RESERVE_UPKEEP_DIVISOR,
  isTransitKind,
  isTransitionReadiness,
  resolveExtraWearMonths,
  resolveReserveExtraWearMonths,
  resolveReserveTransit,
  resolveStackReadiness,
  resolveStackUpkeep,
  resolveUpkeepRate,
  summarizeArmyUpkeep
};
