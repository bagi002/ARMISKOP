import { MAP_KM_PER_UNIT } from '../map/constants.js';
import { SQRT3, cellCenterX, cellCenterY } from '../map/hexGrid.js';

// Pravila bitaka susreta i vazduhoplovnih baza (REQ-SW-353..358); podesavaju se po simulaciji.
const BATTLE_RULE_LIMITS = Object.freeze({
  contactKm: { label: 'Rastojanje susreta (km)', min: 10, max: 100, step: 1, fallback: 30 },
  battleRadiusKm: { label: 'Radijus bitke (km)', min: 10, max: 100, step: 1, fallback: 30 },
  cityRadiusKm: { label: 'Radijus grada (km)', min: 5, max: 50, step: 1, fallback: 10 },
  airBaseRadiusKm: { label: 'Domet vazduhoplovne baze (km)', min: 30, max: 600, step: 10, fallback: 150 },
  attackerBreakRatio: { label: 'Prag poraza napadača (udio snage)', min: 0.05, max: 0.95, step: 0.05, fallback: 0.4 },
  defenderBreakRatio: { label: 'Prag poraza branioca (udio snage)', min: 0.05, max: 0.95, step: 0.05, fallback: 0.25 },
  retreatKm: { label: 'Dubina povlačenja (km)', min: 10, max: 200, step: 5, fallback: 50 },
  breakoutLossRatio: { label: 'Gubici pri proboju iz okruženja', min: 0, max: 1, step: 0.05, fallback: 0.3 },
  garrisonDefenseBonus: { label: 'Bonus odbrane garnizona', min: 0, max: 1, step: 0.05, fallback: 0.2 }
});

const DEFAULT_BATTLE_RULES = Object.freeze(Object.fromEntries(
  Object.entries(BATTLE_RULE_LIMITS).map(([key, limit]) => [key, limit.fallback])
));

const AIR_BASE_CONSTRUCTION_COST = 120000;
const AIR_BASE_UPKEEP_PER_TURN = 3000;

function clampRule(key, value) {
  const limit = BATTLE_RULE_LIMITS[key];
  const number = Number(value);
  if (!Number.isFinite(number)) return limit.fallback;
  return Math.min(limit.max, Math.max(limit.min, number));
}

// Prima JSON tekst, objekat ili null; nepoznata polja se odbacuju.
function normalizeBattleRules(raw) {
  let source = raw;
  if (typeof raw === 'string') {
    try {
      source = JSON.parse(raw);
    } catch {
      source = null;
    }
  }
  return Object.fromEntries(Object.keys(BATTLE_RULE_LIMITS).map((key) => [key, clampRule(key, source?.[key])]));
}

// Razmak susjednih celija (~10,7 km).
const CELL_SPACING_KM = SQRT3 * MAP_KM_PER_UNIT;

function cellDistanceKm(grid, fromCell, toCell) {
  return Math.hypot(cellCenterX(grid, fromCell) - cellCenterX(grid, toCell), cellCenterY(grid, fromCell) - cellCenterY(grid, toCell))
    * MAP_KM_PER_UNIT;
}

// Radijus u km mjeri se na celije uz toleranciju pola celije: 10 km = 1 celija, 30 km = 3, 150 km = 14.
function isWithinKm(grid, fromCell, toCell, km) {
  return cellDistanceKm(grid, fromCell, toCell) <= km + CELL_SPACING_KM / 2;
}

export {
  AIR_BASE_CONSTRUCTION_COST,
  AIR_BASE_UPKEEP_PER_TURN,
  BATTLE_RULE_LIMITS,
  CELL_SPACING_KM,
  DEFAULT_BATTLE_RULES,
  cellDistanceKm,
  isWithinKm,
  normalizeBattleRules
};
