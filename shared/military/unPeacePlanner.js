import { planPeaceAirDeployment } from './generalAirPlanner.js';
import { isSameGeneralOrder } from './generalBlocks.js';
import { distanceKm } from './generalGeometry.js';
import { planUnHotspots } from './unHotspotPolicy.js';

// UN u miru (REQ-SW-818, Issue #261): stalni mali sastav ceka u baznom gradu; kada nastanu zarista,
// snage se postepeno grupisu u tampon gradove zarista, srazmjerno ocjeni (rat > napetost > rizik ustanka).

function unitBlocks(world, pool) {
  const units = new Map(world.armyUnits.map((unit) => [unit.id, unit]));
  return pool.flatMap((block) => block.unitIds.map((id) => {
    const unit = units.get(id);
    return { id, unitIds: [id], cell: unit.cell, strength: unit.strength, kind: block.kind, order: unit.order };
  }));
}

// Najveci ostatak, svako izabrano zariste dobija bar jednu jedinicu.
function quotas(hotspots, count) {
  const chosen = hotspots.slice(0, count);
  const total = chosen.reduce((sum, hotspot) => sum + hotspot.score, 0);
  const shares = chosen.map((hotspot) => ({ hotspot, exact: 1 + (count - chosen.length) * hotspot.score / total }));
  shares.forEach((share) => { share.count = Math.floor(share.exact); });
  let left = count - shares.reduce((sum, share) => sum + share.count, 0);
  [...shares].sort((a, b) => (b.exact - b.count) - (a.exact - a.count)).forEach((share) => {
    if (left > 0) { share.count += 1; left -= 1; }
  });
  return shares;
}

function buildSlots(shares) {
  return shares.flatMap(({ hotspot, count }) => Array.from({ length: count }, (_value, index) => ({
    hotspot, cityId: hotspot.cityIds[index % hotspot.cityIds.length]
  })));
}

function garrisonAction(block, cityId, reason) {
  return { groupId: block.id, unitIds: block.unitIds, payload: { type: 'garrison', targetCityId: cityId }, reason };
}

function assignSlots(world, slots, blocks) {
  const cityById = new Map(world.cities.map((city) => [city.id, city]));
  const free = [...blocks];
  const open = [];
  slots.forEach((slot) => {
    const kept = free.find((block) => isSameGeneralOrder([block], { type: 'garrison', targetCityId: slot.cityId }));
    if (kept) free.splice(free.indexOf(kept), 1);
    else open.push(slot);
  });
  const moves = [];
  while (open.length && free.length) {
    let best = null;
    open.forEach((slot) => free.forEach((block) => {
      const km = distanceKm(world, block.cell, cityById.get(slot.cityId).cell);
      if (!best || km < best.km) best = { slot, block, km };
    }));
    open.splice(open.indexOf(best.slot), 1);
    free.splice(free.indexOf(best.block), 1);
    moves.push(best);
  }
  return { moves, kept: blocks.length - free.length - moves.length, free };
}

// Postepeno: najvise trecina sastava krece u jednom potezu (rat se ne ceka).
function paceMoves(moves, total) {
  const limit = Math.max(1, Math.ceil(total / 3));
  const urgent = moves.filter(({ slot }) => slot.hotspot.kind === 'war');
  const calm = moves.filter(({ slot }) => slot.hotspot.kind !== 'war').sort((a, b) => a.km - b.km);
  return urgent.concat(calm.slice(0, Math.max(0, limit - urgent.length)));
}

function baseOrders(world, blocks) {
  const base = world.cities.find((city) => city.cell === world.baseCell);
  if (!base) return [];
  return blocks.filter((block) => !isSameGeneralOrder([block], { type: 'garrison', targetCityId: base.id }))
    .map((block) => garrisonAction(block, base.id, `UN: stalni sastav u baznom gradu ${base.name}`));
}

function unPeaceOrders(world, pool, notes) {
  const blocks = unitBlocks(world, pool);
  const ground = blocks.filter((block) => block.kind === 'ground');
  const hotspots = planUnHotspots(world);
  const air = planPeaceAirDeployment(world, blocks);
  if (!hotspots.length) {
    notes.push(`UN mir: nema žarišta; stalni sastav (${ground.length} jedinica) čeka u baznom gradu.`);
    return baseOrders(world, ground).concat(air.actions);
  }
  const shares = quotas(hotspots, ground.length);
  const { moves, kept, free } = assignSlots(world, buildSlots(shares), ground);
  const paced = paceMoves(moves, ground.length);
  const actions = paced.map(({ slot, block }) => garrisonAction(block, slot.cityId, `UN tampon: ${slot.hotspot.label}`));
  notes.push(`UN žarišta: ${hotspots.slice(0, 5).map((hotspot) => hotspot.label).join('; ')}${hotspots.length > 5 ? '…' : ''}.`);
  notes.push(`UN tampon: ${shares.map(({ hotspot, count }) => `${hotspot.label} ×${count}`).join(', ') || 'nema jedinica'}`
    + `; zadržano ${kept}, novih naloga ${actions.length}, odloženo ${moves.length - paced.length}, bez zadatka ${free.length}.`);
  return actions.concat(baseOrders(world, free), air.actions);
}

export { unPeaceOrders };
