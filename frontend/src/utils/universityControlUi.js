import {
  GUIDED_WEIGHT_TOLERANCE,
  UNIVERSITY_CONTROL,
  UNIVERSITY_CONTROL_LABELS,
  UNIVERSITY_CONTROL_ORDER,
  clampToGuidance,
  describeUniversityControl,
  guidanceForUniversity
} from '../../../shared/confederation/universityControlPolicy.js';
import { UNIVERSITY_SKILL_WEIGHT_MAX } from '../../../shared/education/index.js';
import { FOREIGN_AUTONOMY_LABELS, FOREIGN_AUTONOMY_ORDER } from '../../../shared/confederation/foreignAutonomyPolicy.js';

// Upravljanje univerzitetima republike (REQ-SW-813): izbor u pravilima i predlogu, napomena na kartici grada.
const UNIVERSITY_CONTROL_OPTIONS = UNIVERSITY_CONTROL_ORDER.map((value) => ({ value, label: UNIVERSITY_CONTROL_LABELS[value].label }));
// Autonomija republike u spoljnim poslovima (REQ-SW-909): izbor u pravilima republika i u predlogu uslova (REQ-SW-931).
const FOREIGN_AUTONOMY_OPTIONS = FOREIGN_AUTONOMY_ORDER.map((value) => ({ value, label: FOREIGN_AUTONOMY_LABELS[value].label }));

// Granice klizaca pod smjernicama KF (REQ-SW-814, #252): { [vjestina]: { min, max, goal } } ili null.
function resolveGuidanceBounds(guidance, maxWeight) {
  if (!guidance?.target) return null;
  return Object.fromEntries(Object.entries(guidance.target).map(([key, goal]) => [key, {
    goal, min: Math.max(0, goal - guidance.tolerance), max: Math.min(maxWeight, goal + guidance.tolerance)
  }]));
}

// Redovi editora sa smjernicom, stvarnim usmjerenjem i opsegom po vještini (REQ-SW-1513). KF pomjera smjernicu, pa
// opseg ide za njom; republika pomjera stvarno usmjerenje, a smjernica i opseg stoje.
function resolveGuidanceRows({ weights, guidance = null, guideline = null }, maxWeight = UNIVERSITY_SKILL_WEIGHT_MAX) {
  const source = guideline ? { target: weights, tolerance: guideline.tolerance } : guidance;
  const bounds = resolveGuidanceBounds(source, maxWeight);
  if (!bounds) return null;
  const actual = guideline ? guideline.actual : weights;
  return Object.fromEntries(Object.entries(bounds).map(([key, row]) => [key, { ...row, actual: actual?.[key] ?? null }]));
}

// Tezine u dozvoljenom opsegu smjernica (brza usmjerenja i zateceno stanje); bez smjernica nepromijenjene.
function fitToGuidance(weights, guidance) {
  return guidance?.target ? clampToGuidance(weights, guidance.target, guidance.tolerance) : weights;
}

// Zajednička smjernica izabranih univerziteta (REQ-SW-1505): kad im KF nije zadala istu, `isMixed` je true i nema
// zajedničkog opsega, pa server svaki univerzitet svodi u njegov.
function sharedGuidance(guidance, universityIds) {
  if (!guidance?.target) return { guidance: null, isMixed: false };
  const [first, ...rest] = universityIds.map((id) => guidanceForUniversity(guidance, id));
  if (!first) return { guidance, isMixed: false };
  const isMixed = rest.some(({ target }) => Object.keys(first.target).some((key) => target[key] !== first.target[key]));
  return { guidance: isMixed ? null : first, isMixed };
}

// Šta za članicu znači usmjerenje koje KF čuva pod smjernicama (REQ-SW-1505).
function describeOwnGuidance(isMinisterSteering) {
  return isMinisterSteering
    ? `Smjernice sada određuje ministar obrazovanja konfederacije prema potrebama fabrika, a republika smije odstupiti najviše ${GUIDED_WEIGHT_TOLERANCE} po vještini. Da važe tvoje, isključi mu usmjerenje univerziteta u Vladi.`
    : `Usmjerenje koje ovdje sačuvaš je smjernica za republiku: ona ga sama prilagođava, ali smije odstupiti najviše ${GUIDED_WEIGHT_TOLERANCE} po vještini.`;
}

// control = null kada grad nije u republici konfederacije; asConfederation = grad otvoren kao KF.
// guidance = smjernice KF (samo pod "guided"); editor republike tada ogranicava klizace.
function resolveUniversityFocusLock(control, asConfederation = false, guidance = null) {
  if (!control) return { locked: false, note: '' };
  const { label, tone } = describeUniversityControl(control);
  if (control === UNIVERSITY_CONTROL.FEDERAL) {
    return {
      locked: !asConfederation, tone, label,
      note: 'Usmjerenje univerziteta republike određuje ministar obrazovanja konfederacije. Autonomiju traži u predlogu uslova konfederaciji.'
    };
  }
  if (control === UNIVERSITY_CONTROL.GUIDED) {
    return {
      locked: false, tone, label, guidance: asConfederation ? null : guidance, reference: asConfederation ? guidance : null,
      note: asConfederation ? describeOwnGuidance(Boolean(guidance?.isMinisterSteering)) : `Republika sama usmjerava univerzitete, ali konfederacija zadaje smjernice: svaka težina smije odstupati najviše ${GUIDED_WEIGHT_TOLERANCE} od smjernica KF, klizači dozvoljavaju samo taj opseg, a dok ih KF ne zada ručno, smjernice se mijenjaju sa potrebama fabrika.`
    };
  }
  return {
    locked: Boolean(asConfederation), tone, label,
    note: 'Univerziteti republike su autonomni: konfederacija ne mijenja njihovo usmjerenje.'
  };
}

export {
  FOREIGN_AUTONOMY_OPTIONS,
  UNIVERSITY_CONTROL_OPTIONS,
  describeOwnGuidance,
  fitToGuidance,
  guidanceForUniversity,
  resolveGuidanceBounds,
  resolveGuidanceRows,
  resolveUniversityFocusLock,
  sharedGuidance
};
