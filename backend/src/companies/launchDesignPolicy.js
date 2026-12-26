import { ABSOLUTE_SHARE } from '../../../shared/weapons/weaponLimits.js';
import { resolveCombatPoints, resolveDesignStats, resolveProductLevel } from './productDesignPolicy.js';

// Osobine modela koji izlazi iz razvoja: nivo iz znanja firme, odnos napada, odbrane i zdravlja iz uloge (REQ-SW-1489).
const SPECIALIZED_MIX = Object.freeze({ balanced: 'defense', defense: 'attack', attack: 'defense', health: 'defense' });
const LEVEL_STEP = 0.01;

function isReplacement(projectType) {
  return projectType === 'upgrade' || projectType === 'family';
}

function resolveDesign({ projectType, details }, base, techLevel) {
  if (projectType === 'economy') return { position: 'economy', mix: base.mix, level: resolveProductLevel(techLevel, 'economy') };
  if (projectType === 'specialized') return { position: base.position, mix: SPECIALIZED_MIX[base.mix] ?? 'defense', level: base.level };
  if (projectType === 'special') return { position: details.position ?? 'premium', mix: details.mix ?? 'balanced', level: details.level };
  const position = details.position ?? base?.position ?? 'standard';
  return { position, mix: base?.mix ?? 'balanced', level: Math.max(resolveProductLevel(techLevel, position), isReplacement(projectType) ? Number(base?.level ?? 0) : 0) };
}

// Porodica druge uloge ima drugaciji odnos osobina, pa se poredi ukupna borbena moc; nivo raste dok nije dostignuta.
function raiseToPredecessor(category, design, role, base) {
  const target = resolveCombatPoints(base);
  const ceiling = Math.max(1, Math.min(ABSOLUTE_SHARE, Number(base.level)));
  let level = design.level;
  let stats = resolveDesignStats(category, level, design.mix, { role });
  while (resolveCombatPoints({ category, ...stats }) + 1e-9 < target && level < ceiling) {
    level = Number(Math.min(ceiling, level + LEVEL_STEP).toFixed(4));
    stats = resolveDesignStats(category, level, design.mix, { role, ceiling });
  }
  return { design: { ...design, level }, stats };
}

// Nova verzija nije ni po jednoj osobini slabija od modela koji zamjenjuje, a nova porodica nije slabija ukupno
// (REQ-SW-1486). Poseban model za tender ima tacno osobine iz ponude, pa ga uloga ne mijenja.
function resolveLaunchDesign(project, base, techLevel) {
  const { projectType, category, role } = project;
  const design = resolveDesign(project, base, techLevel);
  if (projectType === 'special') {
    return { design, stats: resolveDesignStats(category, design.level, design.mix, { ceiling: ABSOLUTE_SHARE, role: project.details.tenderBidId ? null : role }) };
  }
  if (base && projectType === 'family' && base.role !== role) return raiseToPredecessor(category, design, role, base);
  const stats = resolveDesignStats(category, design.level, design.mix, { role });
  if (!base || !isReplacement(projectType)) return { design, stats };
  return { design, stats: Object.fromEntries(Object.entries(stats).map(([key, value]) => [key, Math.max(value, Number(base[key]))])) };
}

export { resolveLaunchDesign };
