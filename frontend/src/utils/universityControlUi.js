import {
  GUIDED_WEIGHT_TOLERANCE,
  UNIVERSITY_CONTROL,
  UNIVERSITY_CONTROL_LABELS,
  UNIVERSITY_CONTROL_ORDER,
  describeUniversityControl
} from '../../../shared/confederation/universityControlPolicy.js';

// Upravljanje univerzitetima republike (REQ-SW-813): izbor u pravilima i predlogu, napomena na kartici grada.
const UNIVERSITY_CONTROL_OPTIONS = UNIVERSITY_CONTROL_ORDER.map((value) => ({ value, label: UNIVERSITY_CONTROL_LABELS[value].label }));

// control = null kada grad nije u republici konfederacije; asConfederation = grad otvoren kao KF.
function resolveUniversityFocusLock(control, asConfederation = false) {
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
      locked: false, tone, label,
      note: `Republika sama usmjerava univerzitete, ali konfederacija zadaje smjernice: svaka tezina smije odstupati najvise ${GUIDED_WEIGHT_TOLERANCE} od smjernica KF, visak se poravnava pri obradi poteza.`
    };
  }
  return {
    locked: Boolean(asConfederation), tone, label,
    note: 'Univerziteti republike su autonomni: konfederacija ne mijenja njihovo usmjerenje.'
  };
}

export { UNIVERSITY_CONTROL_OPTIONS, resolveUniversityFocusLock };
