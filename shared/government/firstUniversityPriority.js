import { resolveUniversityBuildCost } from '../education/universityPolicy.js';
import { planEducationMinister } from './educationMinisterPlanner.js';

// Mandat koji za gradnju trazi kasu vecu od ovoliko cijena (mali procenat, velika rezerva) ne dobija prednost.
const MAX_TARGET_FACTOR = 2;

const eur = (value) => `${Math.round(value).toLocaleString('sr-RS')} EUR`;

// Kasa pri kojoj ministar smije platiti cijenu: mandat mu daje samo procenat kase i cuva rezervu.
// null = mandat uopste ne dozvoljava trosenje.
function resolveSaveTarget(directive, cost) {
  const share = Number(directive.budgetSharePercent) || 0;
  if (share <= 0) return null;
  return Math.ceil(Math.max((cost * 100) / share, cost + (Number(directive.reserve) || 0)));
}

// Zasto mandat ne moze da gradi ni sa punom kasom; null = moze.
function resolveBlockReason(cities, directive, target, cost) {
  if (!directive?.enabled) return 'ministar obrazovanja nema mandat za ulaganje';
  if (target === null) return 'mandat ministra ne dozvoljava trošenje kase';
  if (target > cost * MAX_TARGET_FACTOR) return `mandat ministra dozvoljava gradnju tek kad kasa dostigne ${eur(target)}`;
  const plan = planEducationMinister({ cities, pot: target, directive });
  return plan.actions.some((action) => action.type === 'build') ? null : 'mandat ne gradi univerzitet ili nema slobodnog grada';
}

// Rezerva za prvi univerzitet (REQ-SW-758) dok drzava nema nijedan; inace null.
// spare = stanje kase Obrazovanje iznad njenih obaveza. blockedReason: gradnja trenutno nije moguca, rezerva se prenosi.
function resolveFirstUniversityReserve({ cities = [], directive, spare = 0 }) {
  if (!cities.length || cities.some((city) => (city.universities?.length ?? 0) > 0)) return null;
  const cost = resolveUniversityBuildCost(0);
  const reachable = directive ? resolveSaveTarget(directive, cost) : null;
  const blockedReason = resolveBlockReason(cities, directive, reachable, cost);
  const target = blockedReason ? cost : reachable;
  const reserved = Math.min(Math.max(0, Number(spare) || 0), target);
  return { target, reserved, missing: target - reserved, blockedReason };
}

// Prednost u prilivu (REQ-SW-736, REQ-SW-758): { need, target, reserved, label } dok rezerva nije skupljena; inace null.
function resolveFirstUniversityPriority({ cities = [], directive, spare = 0 }) {
  const reserve = resolveFirstUniversityReserve({ cities, directive: { ...directive, enabled: true }, spare });
  if (!reserve || reserve.blockedReason || reserve.missing <= 0) return null;
  return { need: reserve.missing, target: reserve.target, reserved: reserve.reserved, label: 'štednja za prvi univerzitet' };
}

export { resolveFirstUniversityPriority, resolveFirstUniversityReserve };
