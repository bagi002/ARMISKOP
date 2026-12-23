import { armyCategoryLabels } from './simulationArmyDetailsUi.js';

// Pregled vojske (REQ-SW-1421): jedinice po tipu sa ljudima i popuna po kategoriji.
const TYPE_LABELS = Object.freeze([
  ['infantry', 'Pješadijske'], ['motorized', 'Motorizovane'], ['mechanized', 'Mehanizovane'], ['armored', 'Oklopne'],
  ['artillery', 'Artiljerijske'], ['air_defense', 'PVO'], ['aviation', 'Avijacija'], ['helicopter', 'Helikopteri'],
  ['special', 'Specijalne'], ['mixed', 'Bez određenog tipa']
]);
const KNOWN_TYPES = new Set(TYPE_LABELS.map(([key]) => key));

const listUnits = (groups) => (groups ?? []).filter((group) => group.type === 'unit' && !group.isDefault);
const personnelOf = (unit) => Number(unit.personnel ?? 0) || 0;
const isInReserve = (unit) => unit.zone === 'formation';

function countUnits(units) {
  return { units: units.length, personnel: units.reduce((sum, unit) => sum + personnelOf(unit), 0) };
}

// Svaka jedinica je ili u aktivnom ili u rezervnom sastavu, pa ta dva zbira daju ukupno ljudstvo. Jedinica koja
// ulazi u rezervni sastav ili se aktivira još ne ide u bitke i broji se u rezervnom.
function buildArmyStrength(groups) {
  const units = listUnits(groups);
  const typeOf = (unit) => (KNOWN_TYPES.has(unit.unitType) ? unit.unitType : 'mixed');
  return {
    ...countUnits(units),
    active: countUnits(units.filter((unit) => !isInReserve(unit))),
    reserve: { ...countUnits(units.filter(isInReserve)), changing: units.filter((unit) => isInReserve(unit) && unit.zonePhase).length },
    types: TYPE_LABELS.map(([key, label]) => {
      const own = units.filter((unit) => typeOf(unit) === key);
      return { key, label, ...countUnits(own), reserveUnits: own.filter(isInReserve).length };
    }).filter((row) => row.units > 0)
  };
}

// Jedna radnja po kategoriji: naručuje se ono što niko ne pokriva, a kad je sve u Rezervi dovoljna je popuna.
function resolveSupplyAction({ missing, fromReserve, toBuy }) {
  if (missing <= 0) return null;
  if (toBuy > 0) return 'order';
  return fromReserve > 0 ? 'refill' : 'incoming';
}

// Ima i treba su komadi u jedinicama po formacijskoj tablici, a manjak je isti red kao u Naoružanju i Nabavci (REQ-SW-1335).
function buildSupplyBrief(groups, shortage = []) {
  const units = listUnits(groups);
  const byValue = new Map(shortage.map((row) => [row.value, row]));
  const rows = armyCategoryLabels.map((category) => {
    const entries = units.map((unit) => unit.capacity?.find((entry) => entry.category === category.value)).filter(Boolean);
    const sum = (key) => entries.reduce((total, entry) => total + Math.max(0, Number(entry[key]) || 0), 0);
    const { missing = 0, fromReserve = 0, arriving = 0, toBuy = 0, unitCount = 0 } = byValue.get(category.value) ?? {};
    const row = { ...category, current: sum('current'), maximum: sum('maximum'), missing, fromReserve, arriving, toBuy, unitCount };
    return { ...row, action: resolveSupplyAction(row) };
  });
  const short = rows.filter((row) => row.missing > 0).sort((left, right) => right.toBuy - left.toBuy || right.missing - left.missing);
  return {
    short,
    full: rows.filter((row) => row.missing <= 0 && (row.maximum > 0 || row.current > 0)),
    toBuy: short.reduce((sum, row) => sum + row.toBuy, 0),
    fromReserve: short.reduce((sum, row) => sum + row.fromReserve, 0),
    // Popuna važi za cijelu vojsku. U zaglavlju stoji samo kada je ne nudi nijedan red.
    needsHeadRefill: short.some((row) => row.fromReserve > 0) && !short.some((row) => row.action === 'refill')
  };
}

export { buildArmyStrength, buildSupplyBrief };
