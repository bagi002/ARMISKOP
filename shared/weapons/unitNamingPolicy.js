import { buildHierarchy, collectUnits, resolveDepths, resolveEffectiveType, resolveHeights } from './armyHierarchyPolicy.js';

// Sablon naziva formacija (REQ-SW-326, REQ-SW-327): nivo po broju nivoa ispod, broj dopisivanjem
// rednog broja na broj nadredjene, poseban brojac po nivou na vrhu vojske.
const LEVEL_NOUNS = Object.freeze(['bataljon', 'brigada', 'divizija', 'armija']);

// Avijacija i helikopteri (REQ-SW-513): eskadrila, puk, divizija, armija; rod odredjuje oblik pridjeva.
const AIR_LEVELS = Object.freeze([
  { noun: 'eskadrila', feminine: true },
  { noun: 'puk', feminine: false },
  { noun: 'divizija', feminine: true },
  { noun: 'armija', feminine: true }
]);
// Od divizije navise naziv ne navodi rod: i helikopterska i mjesovita su vazduhoplovne (REQ-SW-1499).
const GENERIC_AIR_LEVEL = 2;
// air_mixed: samo za naziv mjesovite formacije aviona i helikoptera (REQ-SW-816).
const AIR_UNIT_TYPES = new Set(['aviation', 'helicopter', 'air_mixed']);

// [muski rod, zenski rod]
const TYPE_ADJECTIVES = Object.freeze({
  infantry: ['pjesadijski', 'pjesadijska'],
  motorized: ['motorizovani', 'motorizovana'],
  mechanized: ['mehanizovani', 'mehanizovana'],
  armored: ['oklopni', 'oklopna'],
  artillery: ['artiljerijski', 'artiljerijska'],
  aviation: ['vazduhoplovni', 'vazduhoplovna'],
  helicopter: ['helikopterski', 'helikopterska'],
  air_mixed: ['mješoviti vazduhoplovni', 'mješovita vazduhoplovna'],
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
  const namedType = AIR_UNIT_TYPES.has(unitType) && clampLevel(level) >= GENERIC_AIR_LEVEL ? 'aviation' : unitType;
  const adjective = TYPE_ADJECTIVES[namedType]?.[feminine ? 1 : 0] ?? null;
  return [`${number}.`, adjective, noun].filter(Boolean).join(' ');
}

// Mjesovita formacija samo od aviona i helikoptera nosi vazduhoplovne nivoe (puk, divizija, armija).
function namingType(hierarchy, node, unitType) {
  if (unitType !== 'mixed') return unitType;
  const types = collectUnits(hierarchy, node).filter((unit) => Number(unit.personnel ?? 0) > 0).map((unit) => unit.unitType);
  return types.length && types.every((type) => type === 'aviation' || type === 'helicopter') ? 'air_mixed' : unitType;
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
// Plici cvorovi imaju prednost; zauzet broj na istom nivou ili redni broj brata istog nivoa trazi sledeci slobodan.
// compactNode(node) = true: cvor zadrzava redoslijed po starom rednom broju, ali dobija najmanji slobodan (#254).
function planArmyGroupNames(nodes, { compactNode = () => false } = {}) {
  const hierarchy = buildHierarchy(nodes);
  const heights = resolveHeights(hierarchy);
  const depths = resolveDepths(hierarchy);
  // Brojevi su jedinstveni po vidu i nivou (#258): KoV i RV i PVO broje divizije, brigade i pukove odvojeno.
  const byId = new Map(nodes.map((entry) => [String(entry.id), entry]));
  const branchOf = (entry) => {
    let current = entry;
    while (current && !current.branchKind) current = byId.get(String(current.parentId));
    return current ? String(current.id) : '';
  };
  const takenByLevel = new Map();
  const plan = new Map();
  const isTaken = (level, number) => takenByLevel.get(level)?.has(number) ?? false;

  // Brace se broje odvojeno po nivou (#254): divizija ne preskace redne brojeve brigada iste nadredjene.
  const assign = (node, parentNumber, usedByLevel) => {
    const key = String(node.id);
    const level = heights.get(key);
    const takenKey = `${branchOf(node)}:${level}`;
    if (!usedByLevel.has(level)) usedByLevel.set(level, new Set());
    const usedOrdinals = usedByLevel.get(level);
    const fits = (ordinal) => !usedOrdinals.has(ordinal) && !isTaken(takenKey, `${parentNumber}${ordinal}`);
    let ordinal = !compactNode(node) && isValidOrdinal(node.ordinal) && fits(Number(node.ordinal)) ? Number(node.ordinal) : 1;
    while (!fits(ordinal)) ordinal += 1;
    const number = `${parentNumber}${ordinal}`;
    usedOrdinals.add(ordinal);
    if (!takenByLevel.has(takenKey)) takenByLevel.set(takenKey, new Set());
    takenByLevel.get(takenKey).add(number);
    const unitType = resolveEffectiveType(hierarchy, node);
    plan.set(key, { ordinal, number, level, depth: depths.get(key), unitType, templateName: formatTemplateName(number, level, namingType(hierarchy, node, unitType)) });
  };

  // Na vrhu se redni brojevi ponavljaju po nivou, pa vrh nema zajednicki skup brace.
  for (const root of sortByOrdinal(hierarchy.roots)) assign(root, '', new Map());
  let layer = sortByOrdinal(hierarchy.roots);
  while (layer.length > 0) {
    const next = [];
    for (const parent of layer) {
      const kids = sortByOrdinal(hierarchy.childrenOf(parent));
      const usedByLevel = new Map();
      for (const kid of kids) assign(kid, plan.get(String(parent.id)).number, usedByLevel);
      next.push(...kids);
    }
    layer = next;
  }
  return plan;
}

export { AIR_LEVELS, LEVEL_NOUNS, formatTemplateName, planArmyGroupNames, resolveLevelNoun };
