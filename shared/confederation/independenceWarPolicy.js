// Procjena KF pri proglasenju nezavisnosti (REQ-SW-760, Issue #112): otcjepljenje nije besplatno.
// Odluku prvo nosi odnos snaga, a tek onda odnosi: KF koja je jaca brani cjelovitost, osim uz stvarno prijateljstvo
// ili kada vec ratuje, a u republici nema znacajne manjine naroda koji ostaju u KF.
const WAR_SUPERIORITY_MIN = 1.2;
const FRIENDLY_SPLIT_RELATION = 30;
const SECOND_FRONT_RELATION = -10;
const KIN_MINORITY_SHARE = 0.1;

const points = (value) => Math.max(0, Number(value) || 0);

function describeRatio(ratio) {
  return Number.isFinite(ratio) ? `${ratio.toFixed(1)}x jace snage` : 'republika nema vojsku';
}

/**
 * force = { federalPoints, republicPoints, kinShare (0..1), atWar }; federalPoints: KF + lojalne clanice.
 * Vraca { peaceful, reason }.
 */
function assessSecessionWar({ relation, force }) {
  const federal = points(force.federalPoints);
  const republic = points(force.republicPoints);
  const ratio = republic > 0 ? federal / republic : (federal > 0 ? Infinity : 0);
  const kinPercent = Math.round(points(force.kinShare) * 100);
  const value = Math.round(Number(relation) || 0);
  if (ratio < WAR_SUPERIORITY_MIN) {
    return { peaceful: true, reason: `KF nema nadmoc za rat (${ratio.toFixed(1)}x, treba ${WAR_SUPERIORITY_MIN}x)` };
  }
  if (relation >= FRIENDLY_SPLIT_RELATION) {
    return { peaceful: true, reason: `odnos ${value} >= ${FRIENDLY_SPLIT_RELATION}, sporazumni razlaz` };
  }
  if (force.atWar && points(force.kinShare) < KIN_MINORITY_SHARE && relation >= SECOND_FRONT_RELATION) {
    return { peaceful: true, reason: `KF vec ratuje i ne otvara drugi front (odnos ${value}, manjina ${kinPercent}%)` };
  }
  const kin = points(force.kinShare) >= KIN_MINORITY_SHARE ? `, stiti ${kinPercent}% stanovnika naroda koji ostaju u KF` : '';
  return { peaceful: false, reason: `KF brani cjelovitost: ${describeRatio(ratio)}, odnos ${value}${kin}` };
}

export { FRIENDLY_SPLIT_RELATION, KIN_MINORITY_SHARE, SECOND_FRONT_RELATION, WAR_SUPERIORITY_MIN, assessSecessionWar };
