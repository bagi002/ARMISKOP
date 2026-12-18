import { DEFAULT_ELITE_LEVEL, MAX_ELITE_LEVEL, normalizeEliteLevel } from '../weapons/unitElitePolicy.js';

// Rang novih jedinica koje formira general (Issue #364): udarni rodovi i specijalci dobijaju vise nivoe,
// pjesadija i PVO ostaju redovni, a udio elitnih nivoa u vojsci je ogranicen da rezervni/teritorijalni sastav
// ostane redovan. Zeljeni rang po rodu pa se spusta dok nivo nije popunjen.
const PREFERRED_RANK = Object.freeze({
  special: 4, armored: 3, mechanized: 3, helicopter: 3, aviation: 3, artillery: 2, motorized: 2, air_defense: 1, infantry: 1
});
// Najveci udio jedinica vojske na nivou (nivo 1 je neogranicen).
const RANK_SHARE = Object.freeze({ 4: 0.1, 3: 0.2, 2: 0.35 });

function resolveNewUnitRank(army, unitType, plannedUnits = []) {
  const levels = army.groups
    .filter((group) => group.type === 'unit' && !group.isDefault)
    .map((group) => normalizeEliteLevel(group.eliteLevel))
    .concat(plannedUnits.map((unit) => normalizeEliteLevel(unit.eliteLevel)));
  const total = levels.length + 1;
  let rank = Math.min(MAX_ELITE_LEVEL, PREFERRED_RANK[unitType] ?? DEFAULT_ELITE_LEVEL);
  while (rank > DEFAULT_ELITE_LEVEL) {
    const used = levels.filter((level) => level === rank).length;
    if (used + 1 <= Math.ceil(total * RANK_SHARE[rank])) break;
    rank -= 1;
  }
  return rank;
}

export { PREFERRED_RANK, resolveNewUnitRank };
