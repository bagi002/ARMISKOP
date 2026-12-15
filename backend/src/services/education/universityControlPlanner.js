import {
  UNIVERSITY_CONTROL,
  resolveConfederationUniversityWeights
} from '../../../../shared/confederation/universityControlPolicy.js';

// Cilj usmjerenja po univerzitetu (REQ-SW-813): sopstveni univerziteti drzave dobijaju cilj,
// univerziteti republika po pravilu republike (KF cilj, smjernice u granici odstupanja ili bez izmjene).
// controlOf: Map stateId republike -> universityControl; drzava van mape je sama vlada.
function planUniversityWeights(universities, target, controlOf) {
  const planned = [];
  let autonomous = 0;
  for (const university of universities) {
    const control = controlOf.get(university.stateId);
    if (!control) {
      planned.push({ university, weights: target, guided: false });
      continue;
    }
    const weights = resolveConfederationUniversityWeights(control, university.skillWeights, target);
    if (!weights) {
      autonomous += 1;
      continue;
    }
    planned.push({ university, weights, guided: control === UNIVERSITY_CONTROL.GUIDED });
  }
  return { planned, autonomous };
}

export { planUniversityWeights };
