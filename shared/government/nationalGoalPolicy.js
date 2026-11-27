// Nacionalni ciljevi drzave (REQ-SW-686): scenarijski AI bias, blagi lean bez win/lose.
// Completable kind-ovi prestaju da uticu kad su ispunjeni; ongoing ostaju aktivan bias.

const GOAL_LEAN = 0.2;
const MAX_GOALS_PER_STATE = 4;

const NATIONAL_GOAL_KINDS = Object.freeze([
  { key: 'independence', label: 'Nezavisnost', completable: true },
  { key: 'unify_with', label: 'Ujedinjenje', completable: true },
  { key: 'control_cities', label: 'Kontrola gradova', completable: true },
  { key: 'form_state', label: 'Formiranje drzave', completable: true },
  { key: 'protect_kin', label: 'Zastita sunarodnika', completable: false },
  { key: 'status_quo', label: 'Status quo', completable: false },
  { key: 'economic_power', label: 'Ekonomska snaga', completable: false },
  { key: 'alliance_with', label: 'Saveznistvo', completable: true }
]);

const KIND_BY_KEY = new Map(NATIONAL_GOAL_KINDS.map((entry) => [entry.key, entry]));

function isNationalGoalKind(kind) {
  return KIND_BY_KEY.has(kind);
}

function isCompletableGoal(kind) {
  return Boolean(KIND_BY_KEY.get(kind)?.completable);
}

function resolveNationalGoalLabel(kind) {
  return KIND_BY_KEY.get(kind)?.label ?? kind;
}

function lean(value) {
  return Number(value) * GOAL_LEAN;
}

function weightOf(priority, index) {
  const rank = Number.isFinite(Number(priority)) ? Number(priority) : index + 1;
  return 1 / Math.max(1, rank);
}

// Active goals only; weight sums to at most ~1 + lean scaling elsewhere.
function activeGoalWeights(goals = []) {
  const active = (goals ?? []).filter((goal) => goal && isNationalGoalKind(goal.kind) && goal.status !== 'completed');
  const total = active.reduce((sum, goal, index) => sum + weightOf(goal.priority, index), 0) || 1;
  return active.map((goal, index) => ({
    ...goal,
    weight: weightOf(goal.priority, index) / total
  }));
}

function targetStateIdOf(goal) {
  const id = Number(goal?.params?.targetStateId ?? goal?.params?.stateId);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function cityIdsOf(goal) {
  return [...new Set((Array.isArray(goal?.params?.cityIds) ? goal.params.cityIds : [])
    .map((id) => Number(id))
    .filter((id) => Number.isInteger(id) && id > 0))];
}

// world: { confederationId?, alliedStateIds?, heldCityIds?, absorbedIntoStateId?, stateNameKeys? }
function isGoalCompleted(goal, world = {}) {
  if (!isCompletableGoal(goal?.kind)) return false;
  switch (goal.kind) {
    case 'independence':
      return !world.confederationId;
    case 'unify_with': {
      const targetId = targetStateIdOf(goal);
      if (!targetId) return false;
      if (world.absorbedIntoStateId === targetId) return true;
      return Boolean(world.targetAbsorbedIntoSelf);
    }
    case 'control_cities': {
      const cityIds = cityIdsOf(goal);
      if (!cityIds.length) return false;
      const held = world.heldCityIds instanceof Set ? world.heldCityIds : new Set(world.heldCityIds ?? []);
      return cityIds.every((id) => held.has(id));
    }
    case 'form_state': {
      const formed = String(goal.params?.formedStateName ?? '').trim();
      if (!formed) return false;
      const keys = world.stateNameKeys instanceof Set ? world.stateNameKeys : new Set(world.stateNameKeys ?? []);
      return keys.has(formed.toLocaleLowerCase('sr'));
    }
    case 'alliance_with': {
      const targetId = targetStateIdOf(goal);
      if (!targetId) return false;
      const allies = world.alliedStateIds instanceof Set ? world.alliedStateIds : new Set(world.alliedStateIds ?? []);
      return allies.has(targetId);
    }
    default:
      return false;
  }
}

// Soft modifiers for AI planners. Never forces war by itself.
function resolveGoalBias(goals = [], world = {}) {
  const weighted = activeGoalWeights(goals);
  const favorStateScores = new Map();
  const avoidAggressionIds = new Set();
  const captureCityIds = new Set();
  let independenceLean = 0;
  let statusQuoLean = 0;
  let economicLean = 0;
  let protectKinLean = 0;
  let preferredProfile = null;
  let profileScore = 0;

  const bumpFavor = (stateId, amount) => {
    if (!stateId) return;
    favorStateScores.set(stateId, (favorStateScores.get(stateId) ?? 0) + amount);
  };

  for (const goal of weighted) {
    const amount = lean(goal.weight);
    switch (goal.kind) {
      case 'independence':
        independenceLean += amount;
        economicLean += amount * 0.5;
        if (amount > profileScore) {
          preferredProfile = 'economic';
          profileScore = amount;
        }
        break;
      case 'unify_with': {
        const targetId = targetStateIdOf(goal);
        bumpFavor(targetId, amount * 25);
        // Ne napadati KF u kojoj je cilj (npr. BiH dok je RS clanica).
        const hostId = Number(goal.params?.hostConfederationId ?? world.unifyHostConfederationId);
        if (Number.isInteger(hostId) && hostId > 0) avoidAggressionIds.add(hostId);
        if (Array.isArray(goal.params?.avoidStateIds)) {
          goal.params.avoidStateIds.forEach((id) => {
            const n = Number(id);
            if (Number.isInteger(n) && n > 0) avoidAggressionIds.add(n);
          });
        }
        break;
      }
      case 'control_cities':
        cityIdsOf(goal).forEach((id) => captureCityIds.add(id));
        break;
      case 'form_state':
        // Blago: sunarodnici + fokus gradovi; AI potjera ide preko kin vlade (REQ-SW-705).
        protectKinLean += amount;
        cityIdsOf(goal).forEach((id) => captureCityIds.add(id));
        bumpFavor(Number(goal.params?.hostStateId) || null, amount * 8);
        break;
      case 'protect_kin':
        protectKinLean += amount;
        bumpFavor(Number(goal.params?.focusStateId) || null, amount * 10);
        bumpFavor(Number(goal.params?.hostStateId) || null, amount * 8);
        break;
      case 'status_quo':
        statusQuoLean += amount;
        break;
      case 'economic_power':
        economicLean += amount;
        if (amount > profileScore) {
          preferredProfile = 'economic';
          profileScore = amount;
        }
        break;
      case 'alliance_with':
        bumpFavor(targetStateIdOf(goal), amount * 20);
        break;
      default:
        break;
    }
  }

  if (economicLean >= statusQuoLean && economicLean > profileScore * 0.5 && !preferredProfile) {
    preferredProfile = 'developmental';
  }

  return {
    favorStateScores,
    avoidAggressionIds,
    captureCityIds,
    independenceLean,
    statusQuoLean,
    economicLean,
    protectKinLean,
    preferredProfile,
    // Soft score deltas used by treaty / grant / ultimatum pickers.
    relationScoreBonus(stateId) {
      return favorStateScores.get(Number(stateId)) ?? 0;
    },
    aggressionPenalty(stateId) {
      if (!avoidAggressionIds.has(Number(stateId))) return 0;
      return lean(40);
    },
    ultimatumScoreAdjust(stateId) {
      const base = -(favorStateScores.get(Number(stateId)) ?? 0) - (avoidAggressionIds.has(Number(stateId)) ? lean(50) : 0);
      return base - lean(statusQuoLean * 30);
    },
    treatyScoreAdjust(stateId, kind) {
      let score = favorStateScores.get(Number(stateId)) ?? 0;
      if (kind === 'alliance') score += (favorStateScores.get(Number(stateId)) ?? 0) * 0.5;
      score -= lean(statusQuoLean * 5);
      return score;
    },
    grantScoreAdjust(stateId) {
      return favorStateScores.get(Number(stateId)) ?? 0;
    },
    leaveFloorAdjust() {
      // Negative = easier leave (independence); status_quo pushes the other way.
      return Math.round(lean(independenceLean * -8) + lean(statusQuoLean * 6));
    },
    militaryDesireFactor() {
      // status_quo / economic slightly reduce wartime push; control_cities / protect_kin mild increase.
      let factor = 1;
      factor -= lean(statusQuoLean * 0.3);
      factor -= lean(economicLean * 0.15);
      if (captureCityIds.size) factor += lean(0.25);
      factor += lean(protectKinLean * 0.2);
      return Math.max(0.7, Math.min(1.25, factor));
    }
  };
}

// Soft prefer capture_cities / help toward favored states; never invents a war alone.
function preferDefenseGoalKinds(bias, candidateKind, targetStateId = null) {
  if (!bias) return 0;
  let score = 0;
  if (candidateKind === 'capture_cities' && bias.captureCityIds.size) score += lean(15);
  if (targetStateId && bias.avoidAggressionIds.has(Number(targetStateId))) {
    if (candidateKind === 'attack_state' || candidateKind === 'prepare_attack') score -= lean(40);
  }
  if (bias.statusQuoLean > 0 && (candidateKind === 'attack_state' || candidateKind === 'prepare_attack')) {
    score -= lean(bias.statusQuoLean * 20);
  }
  return score;
}

export {
  GOAL_LEAN,
  MAX_GOALS_PER_STATE,
  NATIONAL_GOAL_KINDS,
  activeGoalWeights,
  isCompletableGoal,
  isGoalCompleted,
  isNationalGoalKind,
  lean,
  preferDefenseGoalKinds,
  resolveGoalBias,
  resolveNationalGoalLabel,
  targetStateIdOf,
  cityIdsOf
};
