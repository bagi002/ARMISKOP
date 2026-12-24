// Kontinuum stava clanice (REQ-SW-668 / REQ-SW-669):
// powerBias -50..+50 (− republika, + KF); independenceDesire 0..100% (zelja za nezavisnoscu).
// Diskretni powerFocus / independence ostaju izvedeni za AI i stare scenarije.

const POWER_FOCUS = Object.freeze({
  CONFEDERATION: 'confederation',
  REPUBLIC: 'republic'
});

const INDEPENDENCE_STANCE = Object.freeze({
  LOYAL: 'loyal',
  OPEN: 'open',
  SEPARATIST: 'separatist'
});

const POWER_BIAS = Object.freeze({ min: -50, max: 50, default: 0 });
const INDEPENDENCE_DESIRE = Object.freeze({ min: 0, max: 100, default: 40 });

// Pragovi izvodjenja diskretnih labela.
const LOYAL_DESIRE_MAX = 15;
const SEPARATIST_DESIRE_MIN = 70;
const CONFEDERATION_BIAS_MIN = 1;

const DEFAULT_MEMBER_STANCE = Object.freeze({
  powerBias: POWER_BIAS.default,
  independenceDesire: INDEPENDENCE_DESIRE.default,
  powerFocus: POWER_FOCUS.REPUBLIC,
  independence: INDEPENDENCE_STANCE.OPEN
});

function clampInt(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.max(min, Math.min(max, Math.round(number)));
}

function derivePowerFocus(powerBias) {
  return Number(powerBias) >= CONFEDERATION_BIAS_MIN
    ? POWER_FOCUS.CONFEDERATION
    : POWER_FOCUS.REPUBLIC;
}

function deriveIndependence(independenceDesire) {
  const desire = Number(independenceDesire);
  if (desire <= LOYAL_DESIRE_MAX) return INDEPENDENCE_STANCE.LOYAL;
  if (desire >= SEPARATIST_DESIRE_MIN) return INDEPENDENCE_STANCE.SEPARATIST;
  return INDEPENDENCE_STANCE.OPEN;
}

function powerBiasFromFocus(powerFocus) {
  if (powerFocus === POWER_FOCUS.CONFEDERATION) return 25;
  if (powerFocus === POWER_FOCUS.REPUBLIC) return -25;
  return POWER_BIAS.default;
}

function independenceDesireFromStance(independence) {
  if (independence === INDEPENDENCE_STANCE.LOYAL) return 10;
  if (independence === INDEPENDENCE_STANCE.SEPARATIST) return 80;
  return INDEPENDENCE_DESIRE.default;
}

function normalizePowerFocus(value) {
  const key = String(value ?? '').trim().toLowerCase();
  if (!key || key === POWER_FOCUS.REPUBLIC) return POWER_FOCUS.REPUBLIC;
  if (key === POWER_FOCUS.CONFEDERATION || key === 'kf' || key === 'federal') return POWER_FOCUS.CONFEDERATION;
  return null;
}

function normalizeIndependence(value) {
  const key = String(value ?? '').trim().toLowerCase();
  if (!key || key === INDEPENDENCE_STANCE.OPEN) return INDEPENDENCE_STANCE.OPEN;
  if (key === INDEPENDENCE_STANCE.LOYAL || key === 'never') return INDEPENDENCE_STANCE.LOYAL;
  if (key === INDEPENDENCE_STANCE.SEPARATIST || key === 'leave') return INDEPENDENCE_STANCE.SEPARATIST;
  return null;
}

function readPowerBias(raw = {}) {
  if (raw.powerBias !== undefined || raw.power_bias !== undefined) {
    return clampInt(raw.powerBias ?? raw.power_bias, POWER_BIAS.min, POWER_BIAS.max, POWER_BIAS.default);
  }
  if (raw.powerFocus !== undefined || raw.power_focus !== undefined) {
    const focus = normalizePowerFocus(raw.powerFocus ?? raw.power_focus);
    if (!focus) return { error: 'Težnja snage mora biti "confederation" (jača KF) ili "republic" (jače republike).' };
    return powerBiasFromFocus(focus);
  }
  return POWER_BIAS.default;
}

function readIndependenceDesire(raw = {}) {
  if (raw.independenceDesire !== undefined || raw.independence_desire !== undefined) {
    return clampInt(
      raw.independenceDesire ?? raw.independence_desire,
      INDEPENDENCE_DESIRE.min,
      INDEPENDENCE_DESIRE.max,
      INDEPENDENCE_DESIRE.default
    );
  }
  if (raw.independence !== undefined || raw.independence_stance !== undefined) {
    const independence = normalizeIndependence(raw.independence ?? raw.independence_stance);
    if (!independence) {
      return { error: 'Stav prema nezavisnosti mora biti "loyal", "open" ili "separatist".' };
    }
    return independenceDesireFromStance(independence);
  }
  return INDEPENDENCE_DESIRE.default;
}

// Vraca { stance } ili { error }. Prihvata kontinuum ili legacy enum.
function normalizeMemberStance(raw = {}) {
  if (raw === null || raw === undefined) return { stance: { ...DEFAULT_MEMBER_STANCE } };
  if (typeof raw !== 'object') return { error: 'Stav članice je neispravan.' };

  const powerBias = readPowerBias(raw);
  if (powerBias?.error) return powerBias;
  const independenceDesire = readIndependenceDesire(raw);
  if (independenceDesire?.error) return independenceDesire;

  const powerFocus = derivePowerFocus(powerBias);
  const independence = deriveIndependence(independenceDesire);
  return {
    stance: {
      powerBias,
      independenceDesire,
      powerFocus,
      independence
    }
  };
}

function describeMemberStance(stance) {
  const value = normalizeMemberStance(stance).stance ?? DEFAULT_MEMBER_STANCE;
  const bias = value.powerBias >= 0
    ? `KF +${value.powerBias}`
    : `republika ${value.powerBias}`;
  return `${bias} · nezavisnost ${value.independenceDesire}%`;
}

// Prag odnosa za proglasenje: lojalna zona ne napusta; visa zelja = lakse napusta.
function resolveLeaveRelationFloor(independenceDesire, leaveRelation = -20) {
  const desire = clampInt(independenceDesire, INDEPENDENCE_DESIRE.min, INDEPENDENCE_DESIRE.max, INDEPENDENCE_DESIRE.default);
  if (desire <= LOYAL_DESIRE_MAX) return null;
  return Number(leaveRelation) + Math.round((desire - 40) * 0.5);
}

function prefersStrongConfederation(stance) {
  const value = normalizeMemberStance(stance).stance;
  return value.powerBias >= 15;
}

export {
  CONFEDERATION_BIAS_MIN,
  DEFAULT_MEMBER_STANCE,
  INDEPENDENCE_DESIRE,
  INDEPENDENCE_STANCE,
  LOYAL_DESIRE_MAX,
  POWER_BIAS,
  POWER_FOCUS,
  SEPARATIST_DESIRE_MIN,
  describeMemberStance,
  deriveIndependence,
  derivePowerFocus,
  independenceDesireFromStance,
  normalizeMemberStance,
  powerBiasFromFocus,
  prefersStrongConfederation,
  resolveLeaveRelationFloor
};
