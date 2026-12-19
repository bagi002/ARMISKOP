import { resolveUnitTypeLabel } from '../../../shared/weapons/unitFormationPolicy.js';
import { resolveLevelNoun } from '../../../shared/weapons/unitNamingPolicy.js';

// Ulaz za NATO oznaku (REQ-SW-332, REQ-SW-334) iz grupe vojske, cvora snaga za bitku ili angazovanja.
// Povlacenje i AI popunjavaju paketi kretanja i generala (isRetreating, isAiControlled).
function resolveSymbolStates(node) {
  return {
    reserve: node?.zone === 'formation',
    battle: (node?.engagedBattleId ?? null) !== null || Boolean(node?.hasEngagedDescendant),
    retreat: Boolean(node?.isRetreating),
    ai: Boolean(node?.isAiControlled)
  };
}

function resolveGroupSymbolSpec(group, color) {
  return {
    unitType: group?.effectiveUnitType ?? group?.unitType ?? null,
    dominantTypes: group?.dominantUnitTypes ?? [],
    level: group?.nameLevel ?? null,
    color,
    number: group?.nameNumber ?? null,
    isReserveGroup: Boolean(group?.isDefault),
    states: resolveSymbolStates(group),
    fill: group?.fillRatio ?? null
  };
}

function resolveForceNodeSymbolSpec(node, color) {
  return resolveGroupSymbolSpec({ ...node, effectiveUnitType: node?.unitType ?? null, fillRatio: null }, color);
}

// Angazovane su uvijek jedinice (bataljoni).
function resolveEngagementSymbolSpec(engagement) {
  return {
    unitType: engagement?.unitType ?? null,
    dominantTypes: [],
    level: 0,
    color: engagement?.stateColor ?? null,
    number: null,
    isReserveGroup: false,
    states: { reserve: false, battle: engagement?.status === 'active', retreat: false, ai: false },
    fill: null
  };
}

function describeSymbol(spec) {
  const parts = [resolveUnitTypeLabel(spec.unitType), spec.level === null || spec.isReserveGroup ? null : resolveLevelNoun(spec.level, spec.unitType)];
  if (spec.states.reserve) parts.push('rezervni sastav');
  if (spec.states.battle) parts.push('u bici');
  if (spec.states.retreat) parts.push('povlačenje');
  if (spec.states.ai) parts.push('AI upravlja');
  if (spec.fill !== null && spec.fill !== undefined) parts.push(`popunjenost ${Math.round(spec.fill * 100)}%`);
  return parts.filter(Boolean).join(' · ');
}

export { describeSymbol, resolveEngagementSymbolSpec, resolveForceNodeSymbolSpec, resolveGroupSymbolSpec };
