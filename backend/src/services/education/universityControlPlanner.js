import {
  UNIVERSITY_CONTROL,
  clampToGuidance,
  guidanceForUniversity,
  isWithinGuidance,
  resolveConfederationUniversityWeights
} from '../../../../shared/confederation/universityControlPolicy.js';

// Cilj usmjerenja po univerzitetu (REQ-SW-813): sopstveni univerziteti drzave dobijaju cilj,
// univerziteti republika po pravilu republike (KF cilj, smjernice u granici odstupanja ili bez izmjene).
// controlOf: Map stateId republike -> universityControl; drzava van mape je sama vlada.
// guidance: smjernice KF kad je sama vlada republika pod "guided"; njen cilj se tada svodi u dozvoljeni opseg (REQ-SW-1505).
// isOutside: sadasnje tezine krse smjernicu, pa se ispravljaju bez obzira na prag izmjene.
function planOwnUniversity(university, target, guidance) {
  const own = guidanceForUniversity(guidance, university.id);
  if (!own) return { university, weights: target, guided: false, isOutside: false };
  return {
    university,
    weights: clampToGuidance(target, own.target, own.tolerance),
    guided: true,
    isOutside: !isWithinGuidance(university.skillWeights, own.target, own.tolerance)
  };
}

function planUniversityWeights(universities, target, controlOf, guidance = null) {
  const planned = [];
  let autonomous = 0;
  for (const university of universities) {
    const control = controlOf.get(university.stateId);
    if (!control) {
      planned.push(planOwnUniversity(university, target, guidance));
      continue;
    }
    const weights = resolveConfederationUniversityWeights(control, university.skillWeights, target);
    if (!weights) {
      autonomous += 1;
      continue;
    }
    const guided = control === UNIVERSITY_CONTROL.GUIDED;
    planned.push({ university, weights, guided, isOutside: guided && !isWithinGuidance(university.skillWeights, target) });
  }
  return { planned, autonomous };
}

export { planUniversityWeights };
