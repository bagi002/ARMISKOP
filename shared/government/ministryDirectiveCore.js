// Zajednicko za mandate ministara (REQ-SW-312, REQ-SW-313): stilovi, ciljevi po prioritetu, filteri gradova i budzet.
const CUSTOM_STYLE = 'custom';
// Ulaganje viska (REQ-SW-506): posle ciljeva ministar ulaze ostatak kase, najvise ovaj udio kase po potezu.
const SURPLUS_GOAL = 'invest_surplus';
const SURPLUS_LABEL = 'Ulaganje viska';
const SURPLUS_TURN_SHARE = 0.25;

function clampNumber(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, number));
}

function normalizeIdList(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.map(Number).filter((id) => Number.isInteger(id) && id > 0))];
}

// goals: [{ key, label, description, threshold? }]; styles: { key: { label, hint, budgetSharePercent, goals[] } };
// defaults: pocetne vrednosti posebnih polja; normalizeExtra(source, base) vraca posebna polja mandata.
function createDirectivePolicy({ goals, styles, defaultStyle, defaults = {}, normalizeExtra = () => ({}) }) {
  const findGoal = (key) => goals.find((goal) => goal.key === key) ?? null;

  // Svaki cilj tacno jednom; zadati redosled, pa ostali iz kataloga. Cilj koji nedostaje (dodat poslije
  // cuvanja mandata) ukljucen je samo ako ga sadrzi stil mandata.
  function normalizeGoals(input, styleGoals = []) {
    const seen = new Set();
    const list = [];
    (Array.isArray(input) ? input : []).forEach((entry) => {
      const meta = findGoal(entry?.key);
      if (!meta || seen.has(meta.key)) return;
      seen.add(meta.key);
      const threshold = meta.threshold
        ? clampNumber(entry.threshold, meta.threshold.min, meta.threshold.max, meta.threshold.value)
        : null;
      list.push({ key: meta.key, enabled: Boolean(entry.enabled), threshold });
    });
    goals.filter((meta) => !seen.has(meta.key)).forEach((meta) => {
      list.push({ key: meta.key, enabled: styleGoals.includes(meta.key), threshold: meta.threshold?.value ?? null });
    });
    return list;
  }

  // Stil postavlja ukljucene ciljeve, redosled i procenat budzeta; pragovi ostaju iz trenutnih podesavanja.
  function applyStyle(directive, styleKey) {
    const style = styles[styleKey];
    if (!style) return { ...directive, style: CUSTOM_STYLE };
    const thresholds = new Map((directive.goals ?? []).map((goal) => [goal.key, goal.threshold]));
    const ordered = [...style.goals, ...goals.map((goal) => goal.key).filter((key) => !style.goals.includes(key))];
    return {
      ...directive,
      style: styleKey,
      budgetSharePercent: style.budgetSharePercent,
      goals: normalizeGoals(ordered.map((key) => ({
        key,
        enabled: style.goals.includes(key),
        threshold: thresholds.get(key) ?? findGoal(key).threshold?.value ?? null
      })))
    };
  }

  function defaultDirective() {
    return applyStyle({
      enabled: false,
      reserve: 0,
      skipOccupied: true,
      skipUprisingRisk: false,
      uprisingRiskPercent: 50,
      priorityCityIds: [],
      excludedCityIds: [],
      goals: [],
      ...defaults
    }, defaultStyle);
  }

  function normalize(input = {}) {
    const base = defaultDirective();
    const source = input && typeof input === 'object' ? input : {};
    const excludedCityIds = normalizeIdList(source.excludedCityIds);
    return {
      enabled: Boolean(source.enabled),
      style: styles[source.style] || source.style === CUSTOM_STYLE ? source.style : base.style,
      budgetSharePercent: Math.round(clampNumber(source.budgetSharePercent, 0, 100, base.budgetSharePercent)),
      reserve: clampNumber(source.reserve, 0, 1e12, base.reserve),
      skipOccupied: source.skipOccupied === undefined ? base.skipOccupied : Boolean(source.skipOccupied),
      skipUprisingRisk: Boolean(source.skipUprisingRisk),
      uprisingRiskPercent: Math.round(clampNumber(source.uprisingRiskPercent, 1, 99, base.uprisingRiskPercent)),
      priorityCityIds: normalizeIdList(source.priorityCityIds).filter((id) => !excludedCityIds.includes(id)),
      excludedCityIds,
      investSurplus: source.investSurplus === undefined ? true : Boolean(source.investSurplus),
      goals: normalizeGoals(source.goals ?? base.goals, styles[source.style]?.goals ?? []),
      ...normalizeExtra(source, base)
    };
  }

  return Object.freeze({ goals, styles, findGoal, applyStyle, defaultDirective, normalize });
}

// Raspolozivo ministru u potezu: procenat kase ministarstva, bez rezerve.
function resolveMinisterBudget(directive, pot) {
  const amount = Math.max(0, Number(pot) || 0);
  return Math.max(0, Math.min((amount * directive.budgetSharePercent) / 100, amount - directive.reserve));
}

function isCityEligible(city, directive) {
  if (directive.excludedCityIds.includes(city.id)) return false;
  if (directive.skipOccupied && city.isOccupied) return false;
  if (directive.skipUprisingRisk && Number(city.ownSharePercent ?? 100) < directive.uprisingRiskPercent) return false;
  return true;
}

// Prioritetni gradovi prvi, pa zadati redosled.
function priorityFirst(directive, compare) {
  return (left, right) => {
    const rank = (entry) => (directive.priorityCityIds.includes(entry.cityId ?? entry.id) ? 0 : 1);
    return rank(left) - rank(right) || compare(left, right);
  };
}

function labelPlanEntries(entries, findGoal) {
  return entries.map((entry) => ({
    ...entry, goalLabel: findGoal(entry.goal)?.label ?? entry.goalLabel ?? (entry.goal === SURPLUS_GOAL ? SURPLUS_LABEL : entry.goal)
  }));
}

// Limiti po gradu/fabrici/univerzitetu za ciljeve; u fazi viska se skidaju da kasa ne ostane zarobljena
// (npr. infrastruktura: 8 gradova x 50k = 400k/potez dok kasa raste preko miliona).
const SURPLUS_CAP_KEYS = Object.freeze(['maxPerCity', 'maxPerFactory', 'maxPerUniversity']);

function liftSurplusCaps(directive) {
  const saved = {};
  SURPLUS_CAP_KEYS.forEach((key) => {
    if (directive[key] === undefined) return;
    saved[key] = directive[key];
    directive[key] = 0;
  });
  return saved;
}

// Faza ulaganja viska: runner(plan) trosi plan.remaining, ograniceno na SURPLUS_TURN_SHARE kase u potezu.
function runSurplusStage(plan, pot, directive, runner) {
  if (directive.investSurplus === false || plan.remaining <= 0) return;
  const limit = Math.min(plan.remaining, Math.max(0, Number(pot) || 0) * SURPLUS_TURN_SHARE);
  const kept = plan.remaining - limit;
  plan.remaining = limit;
  const savedCaps = liftSurplusCaps(directive);
  try {
    runner(plan);
  } finally {
    Object.assign(directive, savedCaps);
  }
  plan.remaining += kept;
}

export {
  CUSTOM_STYLE,
  SURPLUS_GOAL,
  SURPLUS_LABEL,
  SURPLUS_TURN_SHARE,
  clampNumber,
  createDirectivePolicy,
  isCityEligible,
  labelPlanEntries,
  priorityFirst,
  resolveMinisterBudget,
  runSurplusStage
};
