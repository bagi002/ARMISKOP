import { buildHierarchy, resolveDepths, resolveEffectiveType, resolveHeights } from './armyHierarchyPolicy.js';

// Sablon naziva formacija (REQ-SW-326, REQ-SW-327): nivo po broju nivoa ispod, broj dopisivanjem
// rednog broja na broj nadredjene, poseban brojac po nivou na vrhu vojske.
const LEVEL_NOUNS = Object.freeze(['bataljon', 'brigada', 'divizija', 'armija']);

// Avijacija i helikopteri (REQ-SW-513): eskadrila, puk, divizija, korpus; rod odredjuje oblik pridjeva.
const AIR_LEVELS = Object.freeze([
  { noun: 'eskadrila', feminine: true },
  { noun: 'puk', feminine: false },
  { noun: 'divizija', feminine: true },
  { noun: 'korpus', feminine: false }
]);
const AIR_UNIT_TYPES = new Set(['aviation', 'helicopter']);

// [muski rod, zenski rod]
const TYPE_ADJECTIVES = Object.freeze({
  infantry: ['pjesadijski', 'pjesadijska'],
  motorized: ['motorizovani', 'motorizovana'],
  mechanized: ['mehanizovani', 'mehanizovana'],
  armored: ['oklopni', 'oklopna'],
  artillery: ['artiljerijski', 'artiljerijska'],
  aviation: ['vazduhoplovni', 'vazduhoplovna'],
  helicopter: ['helikopterski', 'helikopterska'],
  special: ['specijalni', 'specijalna'],
  mixed: [null, 'mjesovita']
});

function clampLevel(level) {
  return Math.min(Math.max(0, level), LEVEL_NOUNS.length - 1);
}

function resolveLevelForm(level, unitType) {
  const index = clampLevel(level);
  if (AIR_UNIT_TYPES.has(unitType)) return AIR_LEVELS[index];
  return { noun: LEVEL_NOUNS[index], feminine: index > 0 };
}

function resolveLevelNoun(level, unitType = null) {
  return resolveLevelForm(level, unitType).noun;
}

function formatTemplateName(number, level, unitType) {
  const { noun, feminine } = resolveLevelForm(level, unitType);
  if (unitType === 'air_defense') return `${number}. ${noun} PVO`;
  const adjective = TYPE_ADJECTIVES[unitType]?.[feminine ? 1 : 0] ?? null;
  return [`${number}.`, adjective, noun].filter(Boolean).join(' ');
}

function isValidOrdinal(value) {
  return Number.isInteger(Number(value)) && Number(value) > 0;
}

function sortByOrdinal(nodes) {
  return [...nodes].sort((left, right) => {
    const leftOrdinal = isValidOrdinal(left.ordinal) ? Number(left.ordinal) : Infinity;
    const rightOrdinal = isValidOrdinal(right.ordinal) ? Number(right.ordinal) : Infinity;
    if (leftOrdinal !== rightOrdinal) return leftOrdinal - rightOrdinal;
    return String(left.id).localeCompare(String(right.id), 'en', { numeric: true });
  });
}

// Plan naziva za celu vojsku: Map id -> { ordinal, number, level, depth, unitType, templateName }.
// Plici cvorovi imaju prednost; zauzet broj na istom nivou ili redni broj brata trazi sledeci slobodan.
function planArmyGroupNames(nodes) {
  const hierarchy = buildHierarchy(nodes);
  const heights = resolveHeights(hierarchy);
  const depths = resolveDepths(hierarchy);
  const takenByLevel = new Map();
  const plan = new Map();
  const isTaken = (level, number) => takenByLevel.get(level)?.has(number) ?? false;

  const assign = (node, parentNumber, usedOrdinals) => {
    const key = String(node.id);
    const level = heights.get(key);
    const fits = (ordinal) => !usedOrdinals.has(ordinal) && !isTaken(level, `${parentNumber}${ordinal}`);
    let ordinal = isValidOrdinal(node.ordinal) && fits(Number(node.ordinal)) ? Number(node.ordinal) : 1;
    while (!fits(ordinal)) ordinal += 1;
    const number = `${parentNumber}${ordinal}`;
    usedOrdinals.add(ordinal);
    if (!takenByLevel.has(level)) takenByLevel.set(level, new Set());
    takenByLevel.get(level).add(number);
    const unitType = resolveEffectiveType(hierarchy, node);
    plan.set(key, { ordinal, number, level, depth: depths.get(key), unitType, templateName: formatTemplateName(number, level, unitType) });
  };

  // Na vrhu se redni brojevi ponavljaju po nivou, pa vrh nema zajednicki skup brace.
  for (const root of sortByOrdinal(hierarchy.roots)) assign(root, '', new Set());
  let layer = sortByOrdinal(hierarchy.roots);
  while (layer.length > 0) {
    const next = [];
    for (const parent of layer) {
      const kids = sortByOrdinal(hierarchy.childrenOf(parent));
      const usedOrdinals = new Set();
      for (const kid of kids) assign(kid, plan.get(String(parent.id)).number, usedOrdinals);
      next.push(...kids);
    }
    layer = next;
  }
  return plan;
}

export { AIR_LEVELS, LEVEL_NOUNS, formatTemplateName, planArmyGroupNames, resolveLevelNoun };
