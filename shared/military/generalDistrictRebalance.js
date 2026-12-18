import { distanceKm } from './generalGeometry.js';
import { isReorganizationTime } from './generalHierarchyDepth.js';

// Teritorijalni rebalans vojnih okruga u miru (REQ-SW-898, Issue #388). Brigada se ne razbija (REQ-SW-865),
// ali kada je njen okrug pun, cijela prelazi u okrug sa najvecim manjkom. Rebalans je dio reorganizacije:
// radi u periodu periodicne reorganizacije (REQ-SW-834) i odmah kada je disbalans tezak (okrugu fale 2+
// jedinice, a drugi ima bar dvostruki udio i bar 2 jedinice viska). Van toga brigade ostaju gdje jesu, pa nema seljakanja.
const MAX_BRIGADE_MOVES_PER_TURN = 2;
const OVERLOAD_RATIO = 2;
const OVERLOAD_MIN_EXCESS = 2;
const SLACK = 1;

function isOverloaded(count, share) {
  return count - share >= OVERLOAD_MIN_EXCESS && count >= OVERLOAD_RATIO * Math.max(1, share);
}

// Tezak disbalans: bar jedan okrug kojem fale 2+ jedinice i bar jedan prepun okrug.
function isSevereImbalance(shares, current) {
  const short = shares.some((share, index) => share - current[index] >= OVERLOAD_MIN_EXCESS);
  return short && shares.some((share, index) => isOverloaded(current[index], share));
}

function resolveRebalanceMode(world, shares, current) {
  if (isReorganizationTime(world.monthIndex, true)) return 'reorganization';
  return isSevereImbalance(shares, current) ? 'imbalance' : null;
}

// Brigada ostaje kod kuce ako sa njom okrug ne prelazi udio za vise od SLACK ili ako njen odlazak ne bi
// smanjio odstupanje okruga od udjela (npr. jedina brigada u okrugu).
function fitsHome(brigade, shares, counts) {
  const share = shares[brigade.home];
  const before = counts[brigade.home];
  const after = before + brigade.members.length;
  return after <= share + SLACK || Math.abs(after - share) <= Math.abs(before - share);
}

function pickTarget(world, districts, brigade, shares, counts) {
  const from = districts[brigade.home].hq.center;
  return districts.map((district, index) => ({ index, gap: shares[index] - counts[index], km: distanceKm(world, from, district.hq.center) }))
    .filter(({ index, gap }) => index !== brigade.home && gap > 0)
    .sort((left, right) => right.gap - left.gap || left.km - right.km || left.index - right.index)[0] ?? null;
}

// brigades: [{ brigadeId, name, members, home }] (redom: starija brigada ostaje kod kuce).
// give(index, block) upisuje dodjelu; vraca premjestanja za izvjestaj generala.
function placeBrigades(world, districts, brigades, { shares, counts, current, give }) {
  const mode = resolveRebalanceMode(world, shares, current);
  const overflow = [];
  for (const brigade of brigades) {
    if (!mode || fitsHome(brigade, shares, counts)) brigade.members.forEach((block) => give(brigade.home, block));
    else overflow.push(brigade);
  }
  const moves = [];
  overflow.sort((left, right) => right.members.length - left.members.length || left.brigadeId - right.brigadeId);
  for (const brigade of overflow) {
    const target = moves.length < MAX_BRIGADE_MOVES_PER_TURN ? pickTarget(world, districts, brigade, shares, counts) : null;
    const index = target ? target.index : brigade.home;
    brigade.members.forEach((block) => give(index, block));
    if (target) moves.push({ brigadeId: brigade.brigadeId, name: brigade.name, from: districts[brigade.home].hq.label, to: districts[index].hq.label });
  }
  return { mode, moves };
}

function rebalanceNote(rebalance) {
  if (!rebalance?.length) return null;
  const moves = rebalance.flatMap(({ moves: list }) => list);
  if (!moves.length) return null;
  const why = rebalance.some(({ mode }) => mode === 'imbalance') ? 'težak disbalans okruga' : 'periodična reorganizacija';
  const list = moves.map(({ name, from, to }) => `${name ?? 'brigada'} ${from} → ${to}`).join('; ');
  return `Teritorijalni rebalans (${why}): ${list}.`;
}

export { MAX_BRIGADE_MOVES_PER_TURN, isSevereImbalance, placeBrigades, rebalanceNote };
