import {
  GUIDED_WEIGHT_TOLERANCE,
  UNIVERSITY_CONTROL,
  UNIVERSITY_CONTROL_LABELS,
  UNIVERSITY_CONTROL_ORDER,
  clampToGuidance,
  describeUniversityControl
} from '../../../shared/confederation/universityControlPolicy.js';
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

// Tezine u dozvoljenom opsegu smjernica (brza usmjerenja i zateceno stanje); bez smjernica nepromijenjene.
function fitToGuidance(weights, guidance) {
  return guidance?.target ? clampToGuidance(weights, guidance.target, guidance.tolerance) : weights;
}

// control = null kada grad nije u republici konfederacije; asConfederation = grad otvoren kao KF.
// guidance = smjernice KF (samo pod "guided"); editor republike tada ogranicava klizace.
function resolveUniversityFocusLock(control, asConfederation = false, guidance = null) {
  if (!control) return { locked: false, note: '' };
  const { label, tone } = describeUniversityControl(control);
  if (control === UNIVERSITY_CONTROL.FEDERAL) {
    return {
      locked: !asConfederation, tone, label,
      note: 'Usmjerenje univerziteta republike odredjuje ministar obrazovanja konfederacije. Autonomiju trazi u predlogu uslova konfederaciji.'
    };
  }
  if (control === UNIVERSITY_CONTROL.GUIDED) {
    return {
      locked: false, tone, label, guidance: asConfederation ? null : guidance,
      note: `Republika sama usmjerava univerzitete, ali konfederacija zadaje smjernice: svaka tezina smije odstupati najvise ${GUIDED_WEIGHT_TOLERANCE} od smjernica KF, klizaci dozvoljavaju samo taj opseg, a smjernice KF se mijenjaju sa potrebama fabrika.`
    };
  }
  return {
    locked: Boolean(asConfederation), tone, label,
    note: 'Univerziteti republike su autonomni: konfederacija ne mijenja njihovo usmjerenje.'
  };
}

export { FOREIGN_AUTONOMY_OPTIONS, UNIVERSITY_CONTROL_OPTIONS, fitToGuidance, resolveGuidanceBounds, resolveUniversityFocusLock };
