import { STAFFING_TABLE } from '../weapons/unitFormationPolicy.js';

// Tesko naoruzanje u Rezervi trazi naoruzane vojnike (REQ-SW-395, REQ-SW-397): kapacitet jedinice za tesko
// naoruzanje racuna se po vojnicima sa puskom, pa bez novih jedinica i pusaka Rezerva nikad ne izlazi na mapu.
const HEAVY_UNIT_TYPES = Object.freeze([
  { category: 'tanks', unitType: 'armored' },
  { category: 'armored_vehicles', unitType: 'mechanized' },
  { category: 'artillery', unitType: 'artillery' },
  { category: 'pvo', unitType: 'air_defense' },
  { category: 'helicopters', unitType: 'helicopter' },
  { category: 'aircraft', unitType: 'aviation' }
]);

// [{ unitType, category, soldiers }] od najvece potrebe; soldiers = vojnika sa puskom da tip primi svo naoruzanje.
function resolveReserveSoldierNeeds(reserveCounts) {
  return HEAVY_UNIT_TYPES.map(({ category, unitType }) => {
    const count = Math.max(0, Number(reserveCounts?.[category]) || 0);
    return { unitType, category, soldiers: Math.ceil((count * 100) / STAFFING_TABLE[unitType][category]) };
  }).filter((need) => need.soldiers > 0).sort((left, right) => right.soldiers - left.soldiers);
}

function sumReserveSoldierNeeds(reserveCounts) {
  return resolveReserveSoldierNeeds(reserveCounts).reduce((sum, need) => sum + need.soldiers, 0);
}

export { HEAVY_UNIT_TYPES, resolveReserveSoldierNeeds, sumReserveSoldierNeeds };
