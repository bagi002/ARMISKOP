import { planUnHotspots } from './unHotspotPolicy.js';

// Sastav UN snaga (REQ-SW-818, Issue #261): lake mirovne snage umjesto trke u naoruzanju sa susjedima.
// Stalni mali sastav u miru; svako zariste trazi jos jedinica, do gornje granice.
const UN_FORCE_MIX = Object.freeze({ infantry: 0.7, mechanized: 0.3 });
const UN_STANDING_UNITS = 3;
const UN_UNITS_PER_HOTSPOT = 2;
const UN_MAX_UNITS = 12;
const UN_MAX_PLANNED_UNITS = 2;

function resolveUnForceTarget(world) {
  const hotspots = planUnHotspots(world).length;
  return { hotspots, units: Math.min(UN_MAX_UNITS, UN_STANDING_UNITS + UN_UNITS_PER_HOTSPOT * hotspots) };
}

function countUnUnits(army) {
  const counts = Object.fromEntries(Object.keys(UN_FORCE_MIX).map((type) => [type, 0]));
  let total = 0;
  (army.groups ?? []).filter((group) => group.type === 'unit' && !group.isDefault).forEach((group) => {
    total += 1;
    const type = group.unitType === 'mechanized' || group.unitType === 'armored' ? 'mechanized' : 'infantry';
    counts[type] += 1;
  });
  return { counts, total };
}

// Rodovi novih jedinica ovog poteza: manjak do cilja, rod koji najvise zaostaje za udjelom (mehanizovana samo
// kada se njeno naoruzanje moze nabaviti).
function planUnForceUnits(army, world, isObtainable) {
  const target = resolveUnForceTarget(world);
  const { counts, total } = countUnUnits(army);
  const types = Object.keys(UN_FORCE_MIX).filter((type) => isObtainable(army, type));
  const picks = [];
  const wanted = Math.min(UN_MAX_PLANNED_UNITS, Math.max(0, target.units - total));
  while (picks.length < wanted && types.length) {
    const size = total + picks.length + 1;
    const type = [...types].sort((left, right) => (UN_FORCE_MIX[right] * size - counts[right]) - (UN_FORCE_MIX[left] * size - counts[left]))[0];
    picks.push(type);
    counts[type] += 1;
  }
  return { units: picks, target };
}

export { planUnForceUnits, resolveUnForceTarget, UN_MAX_UNITS, UN_STANDING_UNITS };
