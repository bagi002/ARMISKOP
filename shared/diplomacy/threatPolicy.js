import { resolveRelationLevel } from './relationPolicy.js';

// Procjena susjeda u miru (REQ-SW-1441, Issue #893): prvo odnos, zatim javna snaga prema našoj, pa važeći sporazum.
// Rezultat je riječ sa razlogom; snaga koja nije javna ne ulazi u ocjenu.
const EXPIRING_TURNS = 4;
const RELATION_WEIGHT = Object.freeze({ hostile: 3, cold: 2, neutral: 1, warm: 0, friendly: 0 });
const PROTECTIVE_KINDS = Object.freeze(['alliance', 'non_aggression']);
const THREAT_LEVELS = Object.freeze({
  war: { key: 'war', label: 'U ratu' },
  high: { key: 'high', label: 'Velika prijetnja' },
  medium: { key: 'medium', label: 'Umjerena prijetnja' },
  low: { key: 'low', label: 'Mala prijetnja' }
});
const STRENGTH_STEPS = Object.freeze([
  { min: 2.5, label: 'višestruko jača', weight: 1 },
  { min: 1.8, label: 'duplo jača', weight: 1 },
  { min: 1.2, label: 'jača', weight: 1 },
  { min: 0.8, label: 'slične snage', weight: 0 },
  { min: 0.55, label: 'slabija', weight: -1 },
  { min: 0.35, label: 'duplo slabija', weight: -1 },
  { min: 0, label: 'višestruko slabija', weight: -1 }
]);

const isKnown = (value) => value !== null && value !== undefined && Number.isFinite(Number(value));

function compareStrength(points, ownPoints) {
  if (!isKnown(points) || !isKnown(ownPoints)) return { label: 'snaga nije poznata', weight: 0, ratio: null };
  if (Number(ownPoints) <= 0) return Number(points) > 0 ? { label: 'jača', weight: 1, ratio: null } : { label: 'slične snage', weight: 0, ratio: 1 };
  const ratio = Number(points) / Number(ownPoints);
  const step = STRENGTH_STEPS.find(({ min }) => ratio >= min);
  return { label: step.label, weight: step.weight, ratio };
}

function assessThreat({ relation, points, ownPoints, treatyKinds = [], isAtWar = false }) {
  const relationLevel = resolveRelationLevel(relation);
  const strength = compareStrength(points, ownPoints);
  const isProtected = treatyKinds.some((kind) => PROTECTIVE_KINDS.includes(kind));
  const weight = RELATION_WEIGHT[relationLevel.key] + strength.weight - (isProtected ? 1 : 0);
  const level = isAtWar ? THREAT_LEVELS.war : weight >= 3 ? THREAT_LEVELS.high : weight === 2 ? THREAT_LEVELS.medium : THREAT_LEVELS.low;
  return { level: level.key, levelLabel: level.label, relationLevel: relationLevel.key, strengthLabel: strength.label, strengthRatio: strength.ratio, isProtected };
}

const ORDER = Object.keys(THREAT_LEVELS);

// Opasniji prvo; unutar iste ocjene lošiji odnos, pa veća snaga.
function compareThreats(left, right) {
  return ORDER.indexOf(left.level) - ORDER.indexOf(right.level) || left.relation - right.relation
    || (right.strengthRatio ?? 0) - (left.strengthRatio ?? 0) || left.name.localeCompare(right.name);
}

// Korak za najopasnijeg: pakt dok odnos nije neprijateljski i zaštite nema, inače odbrana. Uz dobar odnos ili sporazum
// sa malom prijetnjom nema prijedloga.
function suggestStep(threat) {
  if (!threat || (threat.level === 'low' && (threat.isProtected || ['warm', 'friendly'].includes(threat.relationLevel)))) return null;
  return threat.level !== 'war' && !threat.isProtected && threat.relationLevel !== 'hostile' ? 'pact' : 'defense';
}

export { EXPIRING_TURNS, THREAT_LEVELS, assessThreat, compareStrength, compareThreats, suggestStep };
