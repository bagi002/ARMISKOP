import { resolveUniversityBuildCost } from '../education/universityPolicy.js';
import { planEducationMinister } from './educationMinisterPlanner.js';

// Mandat koji za gradnju trazi kasu vecu od ovoliko cijena (mali procenat, velika rezerva) ne dobija prednost.
const MAX_TARGET_FACTOR = 2;

// Kasa pri kojoj ministar smije platiti cijenu: mandat mu daje samo procenat kase i cuva rezervu.
function resolveSaveTarget(directive, cost) {
  const share = Number(directive.budgetSharePercent) || 0;
  if (share <= 0) return null;
  const target = Math.ceil(Math.max((cost * 100) / share, cost + (Number(directive.reserve) || 0)));
  return target <= cost * MAX_TARGET_FACTOR ? target : null;
}

// Stednja za prvi univerzitet (REQ-SW-736): { need, label } dok drzava nema nijedan univerzitet, a ministar bi ga po
// svom mandatu gradio cim skupi novac; inace null. spare = stanje kase Obrazovanje iznad njenih obaveza.
function resolveFirstUniversityPriority({ cities = [], directive, spare = 0 }) {
  if (cities.some((city) => (city.universities?.length ?? 0) > 0)) return null;
  const target = resolveSaveTarget(directive, resolveUniversityBuildCost(0));
  if (target === null || spare >= target) return null;
  const plan = planEducationMinister({ cities, pot: target, directive: { ...directive, enabled: true } });
  if (!plan.actions.some((action) => action.type === 'build')) return null;
  return { need: target - spare, label: 'stednja za prvi univerzitet' };
}

export { resolveFirstUniversityPriority };
