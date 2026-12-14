// Ciljevi generala (REQ-SW-390, REQ-SW-474): vrste, parametri i normalizacija; lista je po prioritetu.
const GOAL_KINDS = Object.freeze([
  { key: 'defend_state', label: 'Odbrana cijele drzave', attack: false },
  { key: 'defend_border', label: 'Odbrana granice ili zone', attack: false },
  { key: 'attack_state', label: 'Napad na drzavu', attack: true },
  { key: 'capture_cities', label: 'Zauzmi gradove', attack: true },
  { key: 'help_ally', label: 'Pomoc savezniku', attack: false },
  { key: 'strategic_reserve', label: 'Strateska rezerva', attack: false },
  { key: 'liberate', label: 'Oslobodi okupirano', attack: true },
  { key: 'prepare_attack', label: 'Priprema napada', attack: true }
]);

const GOAL_KIND_BY_KEY = new Map(GOAL_KINDS.map((kind) => [kind.key, kind]));
const DEFAULT_GOAL = Object.freeze({ id: 0, kind: 'defend_state', priority: 1, params: { reserveSharePercent: 20 } });

function clampNumber(value, min, max, fallback) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback;
}

function positiveId(value) {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : null;
}

function idList(value) {
  return [...new Set((Array.isArray(value) ? value : []).map(positiveId).filter(Boolean))].slice(0, 30);
}

// Vraca { params } ili { error } za poruku korisniku.
function normalizeGoalParams(kind, raw = {}) {
  const source = raw && typeof raw === 'object' ? raw : {};
  switch (kind) {
    case 'defend_state':
      return { params: { reserveSharePercent: clampNumber(source.reserveSharePercent, 0, 80, 20) } };
    case 'defend_border': {
      const targetStateId = positiveId(source.targetStateId);
      const cityId = positiveId(source.cityId);
      if (!targetStateId && !cityId) return { error: 'Izaberi drzavu granice ili grad zone.' };
      // protectedStateIds: drzave koje brani UN tampon mandat (REQ-SW-783); inace ownStates u planeru.
      const protectedStateIds = idList(source.protectedStateIds);
      const params = { targetStateId, cityId, radiusKm: clampNumber(source.radiusKm, 20, 300, 80) };
      return { params: protectedStateIds.length ? { ...params, protectedStateIds } : params };
    }
    case 'attack_state': {
      const targetStateId = positiveId(source.targetStateId);
      if (!targetStateId) return { error: 'Izaberi drzavu koju vojska napada.' };
      const baselineCells = Math.max(0, Math.floor(Number(source.baselineCells) || 0));
      return { params: { targetStateId, maxTerritoryPercent: clampNumber(source.maxTerritoryPercent, 1, 100, 30), baselineCells } };
    }
    case 'prepare_attack': {
      const targetStateId = positiveId(source.targetStateId);
      if (!targetStateId) return { error: 'Izaberi drzavu cijoj granici vojska ide.' };
      return { params: { targetStateId } };
    }
    case 'capture_cities': {
      const cityIds = idList(source.cityIds);
      if (!cityIds.length) return { error: 'Izaberi bar jedan grad.' };
      // first: prednost pred svim drugim napadima (REQ-SW-770).
      return { params: source.first === true ? { cityIds, first: true } : { cityIds } };
    }
    case 'help_ally': {
      const allyStateId = positiveId(source.allyStateId);
      if (!allyStateId) return { error: 'Izaberi saveznika.' };
      return { params: { allyStateId, sharePercent: clampNumber(source.sharePercent, 5, 100, 30) } };
    }
    case 'strategic_reserve':
      return { params: {} };
    case 'liberate':
      // optional officialStateIds: UN restore_territory mandat (REQ-SW-556); inace ownStates u planeru.
      return { params: { officialStateIds: idList(source.officialStateIds) } };
    default:
      return { error: 'Nepoznata vrsta cilja.' };
  }
}

function resolveGoalLabel(kind) {
  return GOAL_KIND_BY_KEY.get(kind)?.label ?? kind;
}

function isAttackGoal(kind) {
  return Boolean(GOAL_KIND_BY_KEY.get(kind)?.attack);
}

// Vojska bez ciljeva brani cijelu drzavu.
function resolveEffectiveGoals(goals) {
  const list = (goals ?? []).filter((goal) => GOAL_KIND_BY_KEY.has(goal.kind));
  return list.length ? [...list].sort((left, right) => left.priority - right.priority) : [DEFAULT_GOAL];
}

export { DEFAULT_GOAL, GOAL_KINDS, isAttackGoal, normalizeGoalParams, resolveEffectiveGoals, resolveGoalLabel };
