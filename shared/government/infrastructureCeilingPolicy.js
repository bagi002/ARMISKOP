import { INFRASTRUCTURE_DECAY_RATE } from '../economy/infrastructurePolicy.js';

// Racionalna gornja granica infrastrukture za ministra (REQ-SW-759, Issue #111). Odrzavanje nivoa L po potezu kosta
// 2% x L x 0.1 x (1 + L/100) EUR po stanovniku: nivo 150 trazi 0.75, a nivo 250 cak 1.75. Broj rodjenih svijeta je
// stalan, pa trka drzava u nivoima iznad granice samo trosi novac koji fali industriji i obrazovanju.
const RATIONAL_RAISE_LEVEL = 120;
const RATIONAL_MAX_LEVEL = 150;
const LEVEL_TOLERANCE = 0.5;
const CEILING_GOALS = Object.freeze(['raise_low', 'births']);

// Granica mandata: racionalna, osim kada ukljucen cilj (rucno podesen mandat) izricito trazi vise.
function resolveInfrastructureCeiling(directive) {
  const wanted = (directive?.goals ?? [])
    .filter((goal) => goal.enabled && CEILING_GOALS.includes(goal.key))
    .map((goal) => Number(goal.threshold) || 0);
  return Math.max(RATIONAL_MAX_LEVEL, ...wanted);
}

// Poeni da grad posle pada ovog poteza ostane na svom nivou, ali najvise na granici: iznad nje nivo sam opada.
function resolveKeepPoints(level, ceiling) {
  return Math.max(0, Math.min(level, ceiling) / (1 - INFRASTRUCTURE_DECAY_RATE) - level);
}

// Grad na granici trazi samo cuvanje; tolerancija pokriva zaokruzivanje posle pada (150 / 0.98 x 0.98).
function isAtInfrastructureCeiling(level, ceiling) {
  return level >= ceiling - LEVEL_TOLERANCE;
}

export {
  RATIONAL_MAX_LEVEL,
  RATIONAL_RAISE_LEVEL,
  isAtInfrastructureCeiling,
  resolveInfrastructureCeiling,
  resolveKeepPoints
};
