import { REGROUP_LIMITS, centerOf } from './territorialRegroupPlanner.js';

// Novi sastav po blizini (REQ-SW-1376): sve jedinice istog vida i roda se iznova dijele na postojece formacije.
// Mali koraci iz planTerritorialRegroup zapnu kada je vojska izmijesana; ovdje se krece iz vise pocetnih podjela.
// Ulaz je isti kao za planTerritorialRegroup. Racun je deterministican: isti sastav uvijek daje isti prijedlog.
const FAR_KM = 120;
const FAR_COST_KM = 60;
// Premjestena jedinica koja bi zavrsila daleko, i dalje nego sto je bila, obara cijelu podjelu.
const WORSE_COST_KM = 200;
const MIN_TOTAL_GAIN_KM = 25;
const MAX_STARTS = 24;
const WORK_BUDGET = 12000;

const distance = (left, right) => Math.hypot(left.x - right.x, left.y - right.y);

// Zbir udaljenosti od sredine; jedinica daleko od svoje formacije nosi dodatak, da ih ostane sto manje.
function costOf(members) {
  const center = centerOf(members);
  if (!center) return 0;
  return members.reduce((sum, member) => {
    const km = distance(member, center);
    return sum + km + (km >= FAR_KM ? FAR_COST_KM : 0);
  }, 0);
}

function createRandom(seed) {
  let state = seed;
  return (limit) => {
    state = (state * 16807) % 2147483647;
    return state % limit;
  };
}

const swapIn = (members, removed, added) => members.map((member) => (member === removed ? added : member));

function tryPair(groups, costs, bounds, left, right) {
  for (const member of groups[left]) {
    if (member.locked) continue;
    if (groups[left].length > bounds[left].min && groups[right].length < bounds[right].max
      && accept(groups, costs, left, right, [groups[left].filter((entry) => entry !== member), [...groups[right], member]])) return true;
    for (const partner of groups[right]) {
      if (partner.locked) continue;
      if (accept(groups, costs, left, right, [swapIn(groups[left], member, partner), swapIn(groups[right], partner, member)])) return true;
    }
  }
  return false;
}

function accept(groups, costs, left, right, [nextLeft, nextRight]) {
  const [leftCost, rightCost] = [costOf(nextLeft), costOf(nextRight)];
  if (leftCost + rightCost >= costs[left] + costs[right] - 1) return false;
  groups[left] = nextLeft;
  groups[right] = nextRight;
  costs[left] = leftCost;
  costs[right] = rightCost;
  return true;
}

function improve(groups, bounds) {
  const costs = groups.map(costOf);
  for (let isBetter = true; isBetter;) {
    isBetter = false;
    for (let left = 0; left < groups.length; left += 1) {
      for (let right = 0; right < groups.length; right += 1) {
        while (left !== right && tryPair(groups, costs, bounds, left, right)) isBetter = true;
      }
    }
  }
  return costs.reduce((sum, cost) => sum + cost, 0);
}

function shuffle(groups, random) {
  const next = groups.map((members) => [...members]);
  const slots = next.flatMap((members, group) => members.map((member, at) => ({ group, at, member })).filter(({ member }) => !member.locked));
  for (let index = slots.length - 1; index > 0; index -= 1) {
    const [a, b] = [slots[index], slots[random(index + 1)]];
    [next[a.group][a.at], next[b.group][b.at]] = [next[b.group][b.at], next[a.group][a.at]];
  }
  return next;
}

const keptIn = (members, formationId) => members.filter((member) => member.formationId === formationId).length;

// Ista podjela sa sto manje prelazaka: formacija zadrzava onu grupu u kojoj je najvise njenih jedinica.
function relabel(groups, formations, bounds) {
  const isFree = (index) => groups[index].every((member) => !member.locked);
  const fits = (index, size) => size >= bounds[index].min && size <= bounds[index].max;
  for (let isBetter = true; isBetter;) {
    isBetter = false;
    for (let left = 0; left < groups.length; left += 1) {
      for (let right = left + 1; right < groups.length; right += 1) {
        if (!isFree(left) || !isFree(right) || !fits(left, groups[right].length) || !fits(right, groups[left].length)) continue;
        const [a, b] = [formations[left].id, formations[right].id];
        if (keptIn(groups[right], a) + keptIn(groups[left], b) <= keptIn(groups[left], a) + keptIn(groups[right], b)) continue;
        [groups[left], groups[right]] = [groups[right], groups[left]];
        isBetter = true;
      }
    }
  }
}

function countWorse(groups, formations, startKm) {
  return groups.reduce((total, members, index) => {
    const center = centerOf(members);
    return total + members.filter((member) => {
      const km = distance(member, center);
      return member.formationId !== formations[index].id && km >= FAR_KM && km > startKm.get(member.id);
    }).length;
  }, 0);
}

function planPool(members, formations, limits) {
  const start = formations.map(({ id, pool }) => members.filter((member) => member.formationId === id)
    .map((member) => (member.pool === pool ? member : { ...member, locked: true })));
  const bounds = start.map(({ length }) => ({ min: Math.min(limits.minMembers, length), max: Math.max(limits.maxMembers, length) }));
  const startCost = start.reduce((sum, group) => sum + costOf(group), 0);
  const startKm = new Map(start.flatMap((group) => {
    const center = centerOf(group);
    return group.map((member) => [member.id, distance(member, center)]);
  }));
  const starts = Math.max(3, Math.min(MAX_STARTS, Math.round(WORK_BUDGET / Math.max(1, members.length ** 2))));
  const random = createRandom(20261 + members.length);
  let best = null;
  for (let attempt = 0; attempt < starts; attempt += 1) {
    const groups = attempt ? shuffle(start, random) : start.map((group) => [...group]);
    const spread = improve(groups, bounds);
    relabel(groups, formations, bounds);
    const cost = spread + countWorse(groups, formations, startKm) * WORSE_COST_KM;
    if (!best || cost < best.cost - 1) best = { groups, cost };
  }
  if (!best || startCost - best.cost < MIN_TOTAL_GAIN_KM) return [];
  return best.groups.flatMap((group, index) => group.filter((member) => member.formationId !== formations[index].id)
    .map((member) => ({ memberId: member.id, fromId: member.formationId, toId: formations[index].id })));
}

function planThoroughRegroup(members, formations, options = {}) {
  const limits = { ...REGROUP_LIMITS, ...options };
  const pools = [...new Set(formations.map(({ pool }) => pool))];
  return {
    moves: pools.flatMap((pool) => {
      const own = formations.filter((formation) => formation.pool === pool);
      const ids = new Set(own.map(({ id }) => id));
      return own.length > 1 ? planPool(members.filter((member) => ids.has(member.formationId)), own, limits) : [];
    })
  };
}

export { FAR_KM, planThoroughRegroup };
