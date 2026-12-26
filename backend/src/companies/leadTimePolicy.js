import { PLANNING_HORIZON_TURNS, SETUP_SHARES } from './companyConstants.js';

// Planer standardnog rasporeda (plan 3.3, 7.2): iz istog snimka kapaciteta i postojecih ugovora.
// capacityByOffset[i] = bodovi rada kategorije u potezu currentTurn + 1 + i (samo izgradjene linije).
// Konzervisana linija se racuna samo ako je jedina u kategoriji, jer se samo tada reaktivira (REQ-SW-223).
function buildCapacityTimeline(lines, currentTurn, horizon = PLANNING_HORIZON_TURNS) {
  const hasWorkable = lines.some((line) => ['active', 'idle', 'building'].includes(line.state));
  return Array.from({ length: horizon }, (_, index) => {
    const turn = Number(currentTurn) + 1 + index;
    return lines.reduce((sum, line) => {
      if (line.state === 'sold') return sum;
      if (line.state === 'mothballed' && (hasWorkable || index < 2)) return sum;
      if (line.state === 'building' && Number(line.readyTurn) > turn) return sum;
      const ramp = line.state === 'building' && Number(line.readyTurn) === turn ? 0.5 : 1;
      return sum + Number(line.capacityPoints || 0) * ramp;
    }, 0);
  });
}

// Postojece ugovorne obaveze trose kapacitet od prvog poteza (redom roka); model u razvoju tek od kraja razvoja (startOffset).
function subtractCommittedWork(timeline, committedOrders) {
  const free = [...timeline];
  const sorted = [...committedOrders].sort((left, right) => Number(left.dueTurn ?? 9999) - Number(right.dueTurn ?? 9999));

  for (const order of sorted) {
    let work = Math.max(0, Number(order.remainingWork || 0));
    for (let index = Math.max(0, Number(order.startOffset || 0)); index < free.length && work > 0; index += 1) {
      const used = Math.min(free[index], work);
      free[index] -= used;
      work -= used;
    }
  }

  return free;
}

// Raspored nove kolicine: komadi po potezu iz slobodnog kapaciteta; priprema ako linija ne radi taj proizvod.
function planProductionSchedule({ freeTimeline, workPerUnit, workPoints, quantity, needsSetup, currentTurn, startOffset = 0 }) {
  const perUnit = Math.max(1, Number(workPerUnit ?? workPoints) || 1);
  const schedule = [];
  let remaining = Math.max(0, Number(quantity) || 0);
  let carried = 0;
  let setupPending = Boolean(needsSetup);

  for (let index = startOffset; index < freeTimeline.length && remaining > 0; index += 1) {
    let points = Math.max(0, freeTimeline[index]);

    if (setupPending && points > 0) {
      points = Math.max(0, points - freeTimeline[index] * SETUP_SHARES.family);
      setupPending = false;
    }

    const units = Math.min(remaining, Math.floor((carried + points) / perUnit));
    carried = units > 0 ? carried + points - units * perUnit : carried + points;
    carried = Math.max(0, Math.min(carried, perUnit - 1));
    remaining -= units;

    if (units > 0) {
      schedule.push({ turn: Number(currentTurn) + 1 + index, quantity: units });
    }
  }

  return { schedule, unscheduled: remaining };
}

function resolveFirstAvailableTurn(freeTimeline, workPerUnit, needsSetup, currentTurn) {
  const plan = planProductionSchedule({ freeTimeline, workPerUnit, quantity: 1, needsSetup, currentTurn });
  return plan.schedule[0]?.turn ?? null;
}

// Najvise komada koje slobodan kapacitet moze da napravi u horizontu planiranja (REQ-SW-224).
function resolveProducibleUnits(freeTimeline, workPerUnit, needsSetup, currentTurn) {
  const plan = planProductionSchedule({ freeTimeline, workPerUnit, quantity: Number.MAX_SAFE_INTEGER, needsSetup, currentTurn });
  return plan.schedule.reduce((sum, entry) => sum + entry.quantity, 0);
}

// Najvise maxBatches serija ravnomernih po kolicini, redom proizvodnje (REQ-SW-193);
// serija se predaje u potezu kada je njen poslednji komad gotov.
function compactSchedule(schedule, maxBatches = 4) {
  if (schedule.length <= maxBatches) return schedule.map((entry) => ({ ...entry }));
  const total = schedule.reduce((sum, entry) => sum + entry.quantity, 0);
  const batches = [];
  let produced = 0;
  let pending = 0;
  for (const entry of schedule) {
    produced += entry.quantity;
    pending += entry.quantity;
    if (produced >= (total * (batches.length + 1)) / maxBatches - 1e-9 || entry === schedule[schedule.length - 1]) {
      batches.push({ turn: entry.turn, quantity: pending });
      pending = 0;
    }
  }
  return batches;
}

export { buildCapacityTimeline, compactSchedule, planProductionSchedule, resolveFirstAvailableTurn, resolveProducibleUnits, subtractCommittedWork };
