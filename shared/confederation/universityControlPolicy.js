// Upravljanje univerzitetima republike u konfederaciji (REQ-SW-813, Issue #248).
// federal: ministar obrazovanja KF postavlja usmjerenje, republika ga ne mijenja.
// guided: KF zadaje smjernice, republika sama usmjerava u granici odstupanja od smjernica KF.
// autonomous: univerziteti republike su autonomni, KF ih ne dira.
const UNIVERSITY_CONTROL = Object.freeze({ FEDERAL: 'federal', GUIDED: 'guided', AUTONOMOUS: 'autonomous' });
const UNIVERSITY_CONTROL_ORDER = Object.freeze([UNIVERSITY_CONTROL.FEDERAL, UNIVERSITY_CONTROL.GUIDED, UNIVERSITY_CONTROL.AUTONOMOUS]);
const DEFAULT_UNIVERSITY_CONTROL = UNIVERSITY_CONTROL.GUIDED;
// Najvece odstupanje tezine vjestine (0-10) od smjernica KF u rezimu "guided".
const GUIDED_WEIGHT_TOLERANCE = 3;

const UNIVERSITY_CONTROL_LABELS = Object.freeze({
  federal: { label: 'Upravlja KF', short: 'univerziteti pod KF', tone: 'red' },
  guided: { label: 'Smjernice KF', short: 'smjernice KF za univerzitete', tone: 'gold' },
  autonomous: { label: 'Autonomija univerziteta', short: 'autonomija univerziteta', tone: 'green' }
});

function isUniversityControl(value) {
  return UNIVERSITY_CONTROL_ORDER.includes(value);
}

function normalizeUniversityControl(value) {
  if (value === undefined || value === null || value === '') return { control: undefined };
  if (!isUniversityControl(value)) return { error: 'Upravljanje univerzitetima je federal, guided ili autonomous.' };
  return { control: value };
}

function resolveUniversityControl(rules) {
  return isUniversityControl(rules?.universityControl) ? rules.universityControl : DEFAULT_UNIVERSITY_CONTROL;
}

function describeUniversityControl(value) {
  return UNIVERSITY_CONTROL_LABELS[isUniversityControl(value) ? value : DEFAULT_UNIVERSITY_CONTROL];
}

// KF ustupa najvise jedan stepen po pregovoru; manje autonomije republika moze dobiti odmah.
function grantUniversityControl(requested, current) {
  const from = resolveUniversityControl({ universityControl: current });
  if (!isUniversityControl(requested)) return from;
  const step = UNIVERSITY_CONTROL_ORDER.indexOf(requested) - UNIVERSITY_CONTROL_ORDER.indexOf(from);
  return step > 1 ? UNIVERSITY_CONTROL_ORDER[UNIVERSITY_CONTROL_ORDER.indexOf(from) + 1] : requested;
}

function universityIndex(value) {
  return UNIVERSITY_CONTROL_ORDER.indexOf(resolveUniversityControl({ universityControl: value }));
}

// Politika KF (REQ-SW-849): ne daje vise autonomije od granice, ali ne oduzima vec datu.
function capUniversityControl(granted, current, max) {
  if (!isUniversityControl(max)) return granted;
  const limit = Math.max(universityIndex(current), universityIndex(max));
  return universityIndex(granted) > limit ? UNIVERSITY_CONTROL_ORDER[limit] : granted;
}

// Sljedeci stepen autonomije do granice; null kada je granica dostignuta.
function nextUniversityControl(current, max) {
  const from = universityIndex(current);
  return from < universityIndex(max) ? UNIVERSITY_CONTROL_ORDER[from + 1] : null;
}

// Tezine univerziteta u granici smjernica KF: svaka vjestina najvise +-tolerancija od cilja KF.
function clampToGuidance(current, target, tolerance = GUIDED_WEIGHT_TOLERANCE) {
  return Object.fromEntries(Object.entries(target).map(([key, goal]) => {
    const value = Number(current?.[key] ?? goal);
    return [key, Math.max(goal - tolerance, Math.min(goal + tolerance, value))];
  }));
}

// Je li svaka tezina u dozvoljenom opsegu smjernice (REQ-SW-1505).
function isWithinGuidance(current, target, tolerance = GUIDED_WEIGHT_TOLERANCE) {
  const allowed = clampToGuidance(current, target, tolerance);
  return Object.keys(target).every((key) => Number(current?.[key] ?? 0) === allowed[key]);
}

// Smjernica koja vazi za jedan univerzitet: ona koju je igrac KF zadao bas njemu, inace zajednicki cilj KF (REQ-SW-1505).
function guidanceForUniversity(guidance, universityId) {
  if (!guidance) return null;
  const own = guidance.targets?.[universityId];
  return {
    target: own ?? guidance.target, tolerance: guidance.tolerance, isManual: Boolean(own), isMinisterSteering: Boolean(guidance.isMinisterSteering)
  };
}

// Sta KF radi sa univerzitetom republike, prema pravilu republike; null = ne dira ga.
function resolveConfederationUniversityWeights(control, current, target) {
  if (control === UNIVERSITY_CONTROL.AUTONOMOUS) return null;
  if (control === UNIVERSITY_CONTROL.FEDERAL) return target;
  return clampToGuidance(current, target);
}

// Moze li vlada same republike usmjeravati svoje univerzitete.
function memberSteersUniversities(control) {
  return control !== UNIVERSITY_CONTROL.FEDERAL;
}

export {
  DEFAULT_UNIVERSITY_CONTROL,
  GUIDED_WEIGHT_TOLERANCE,
  UNIVERSITY_CONTROL,
  UNIVERSITY_CONTROL_LABELS,
  UNIVERSITY_CONTROL_ORDER,
  capUniversityControl,
  clampToGuidance,
  describeUniversityControl,
  grantUniversityControl,
  guidanceForUniversity,
  isUniversityControl,
  isWithinGuidance,
  memberSteersUniversities,
  nextUniversityControl,
  normalizeUniversityControl,
  resolveConfederationUniversityWeights,
  resolveUniversityControl
};
