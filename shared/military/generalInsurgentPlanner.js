import { planBattles } from './generalBattlePlanner.js';
import { isSameGeneralOrder, resolveFreeBlocks, toUnitBlocks } from './generalBlocks.js';
import { CITY_THREAT_KM, THREAT_RADIUS_KM, distanceKm, holderOf, sumStrengthNear } from './generalGeometry.js';
import { ARRIVED_KM } from './generalSectorAssign.js';
import { idleWarOrders } from './generalWarIdle.js';

// Ustanicka vojska u ratu iz ustanka (REQ-SW-882): izbjegava velike bitke i drzi sto vise gradova.
// Bataljoni idu pojedinacno: svaki svoj grad dobija garnizon (veci gradovi prvi), a slobodni bataljoni
// napadaju samo slabo branjene neprijateljske gradove (prvo sa nasim narodom), najvise po dva na grad.
// Grad pred kojim stoji visestruko jaca vojska se ne pojacava, a beznadezne bitke se napustaju.
const INSURGENT_RULES = Object.freeze({
  hopelessRatio: 1,
  attackSuperiority: 1.5,
  maxAttackersPerCity: 2,
  maxAttackKm: 150, // REQ-SW-904: samo obliznji slabo branjeni gradovi (ranije 250 km, RSK -> Rijeka)
  overwhelmedRatio: 3,
  liberationShare: 0.1
});

function ourGarrison(world, cell, fixedUnits, committed) {
  return sumStrengthNear(world, fixedUnits, cell, ARRIVED_KM)
    + committed.filter((entry) => distanceKm(world, entry.cell, cell) <= ARRIVED_KM).reduce((sum, entry) => sum + entry.strength, 0);
}

function takeNearest(world, pool, cell, maxKm = Infinity) {
  let best = -1;
  let bestKm = Infinity;
  pool.forEach((block, index) => {
    const km = distanceKm(world, block.cell, cell);
    if (km <= maxKm && km < bestKm) {
      best = index;
      bestKm = km;
    }
  });
  return best < 0 ? null : pool.splice(best, 1)[0];
}

// Blok sa zadatkom (nov ili zadrzan isti nalog) nije "bez zadatka" za REQ-SW-903 (ctx.tasked).
function order(world, block, payload, reason, ctx) {
  block.unitIds.forEach((id) => ctx.tasked.add(id));
  const units = block.unitIds.map((id) => world.armyUnits.find((unit) => unit.id === id)).filter(Boolean);
  return isSameGeneralOrder(units, payload) ? null : { groupId: block.id, unitIds: block.unitIds, payload, reason };
}

// Svoji gradovi: veci prvi; bataljon koji vec stoji u gradu ostaje u njemu.
function garrisonOwnCities(world, pool, ctx) {
  const own = world.cities.filter((city) => holderOf(world, city.cell) === world.stateId)
    .sort((left, right) => right.population - left.population || left.id - right.id);
  own.forEach((city) => {
    if (ourGarrison(world, city.cell, ctx.fixedUnits, ctx.committed) > 0) {
      ctx.held += 1;
      return;
    }
    const threat = sumStrengthNear(world, ctx.enemyUnits, city.cell, THREAT_RADIUS_KM);
    const block = takeNearest(world, pool, city.cell);
    if (!block) return;
    if (threat > block.strength * INSURGENT_RULES.overwhelmedRatio) {
      pool.push(block);
      ctx.abandoned.push(city.name);
      return;
    }
    ctx.held += 1;
    ctx.committed.push({ cell: city.cell, strength: block.strength });
    const action = order(world, block, { type: 'garrison', targetCityId: city.id }, `Ustanici: garnizon u gradu ${city.name}`, ctx);
    if (action) ctx.actions.push(action);
  });
  return own;
}

// Neprijateljski gradovi: prvo sa najvise naseg naroda, pa veci; napad samo uz nadmoc nad odbranom grada.
function attackWeakCities(world, pool, ctx) {
  const shareOf = (city) => world.insurgency.kinShareByCity?.get(city.id) ?? 0;
  const targets = world.cities.filter((city) => world.enemyStates.has(holderOf(world, city.cell)))
    .sort((left, right) => Number(shareOf(right) >= INSURGENT_RULES.liberationShare) - Number(shareOf(left) >= INSURGENT_RULES.liberationShare)
      || right.population - left.population || shareOf(right) - shareOf(left) || left.id - right.id);
  for (const city of targets) {
    if (!pool.length) break;
    const defense = sumStrengthNear(world, ctx.enemyUnits, city.cell, CITY_THREAT_KM);
    const need = Math.max(1, defense * INSURGENT_RULES.attackSuperiority);
    const chosen = [];
    let strength = 0;
    while (strength < need && chosen.length < INSURGENT_RULES.maxAttackersPerCity) {
      const block = takeNearest(world, pool, city.cell, INSURGENT_RULES.maxAttackKm);
      if (!block) break;
      chosen.push(block);
      strength += block.strength;
    }
    if (strength < need) {
      pool.push(...chosen);
      if (chosen.length) ctx.tooStrong += 1;
      continue;
    }
    ctx.attacked.push(city.name);
    chosen.forEach((block) => {
      const action = order(world, block, { type: 'attack', targetCityId: city.id }, `Ustanici: napad na slabo branjen grad ${city.name} (odbrana ${Math.round(defense)})`, ctx);
      if (action) ctx.actions.push(action);
    });
  }
}

// Visak: pojacanje svog grada pod najvecom prijetnjom koju jos mozemo izdrzati, inace najblizi svoj grad.
function reinforce(world, pool, own, ctx) {
  pool.forEach((block) => {
    const ranked = own.map((city) => ({
      city, gap: sumStrengthNear(world, ctx.enemyUnits, city.cell, THREAT_RADIUS_KM) - ourGarrison(world, city.cell, ctx.fixedUnits, ctx.committed)
    })).filter(({ gap }) => gap > 0 && gap <= block.strength * INSURGENT_RULES.overwhelmedRatio)
      .sort((left, right) => right.gap - left.gap);
    const city = ranked[0]?.city ?? [...own].sort((left, right) => distanceKm(world, block.cell, left.cell) - distanceKm(world, block.cell, right.cell))[0];
    if (!city) return;
    ctx.committed.push({ cell: city.cell, strength: block.strength });
    const action = order(world, block, { type: 'garrison', targetCityId: city.id }, `Ustanici: pojačanje grada ${city.name}`, ctx);
    if (action) ctx.actions.push(action);
  });
}

function planInsurgentMoves(world, params = {}) {
  const blocks = toUnitBlocks(world, resolveFreeBlocks(world));
  const freeIds = new Set(blocks.flatMap((block) => block.unitIds));
  const battlePlan = planBattles(world, blocks, { ...params, allowRetreat: true, hopelessRatio: INSURGENT_RULES.hopelessRatio });
  const pool = blocks.filter((block) => block.kind === 'ground');
  const ctx = {
    actions: [...battlePlan.actions],
    committed: [],
    fixedUnits: world.armyUnits.filter((unit) => unit.cell !== null && unit.zone === 'active' && !freeIds.has(unit.id)),
    enemyUnits: world.units.filter((unit) => world.enemyStates.has(unit.stateId) && unit.cell !== null && unit.zone === 'active'),
    held: 0,
    abandoned: [],
    attacked: [],
    tooStrong: 0,
    tasked: new Set()
  };
  const own = garrisonOwnCities(world, pool, ctx);
  attackWeakCities(world, pool, ctx);
  reinforce(world, pool, own, ctx);
  // REQ-SW-903(2) i za ustanike (Issue #409): blok bez zadatka ne nastavlja stari daleki nalog generala.
  const idle = pool.filter((block) => !block.unitIds.some((id) => ctx.tasked.has(id)));
  ctx.actions.push(...idleWarOrders(world, idle, ctx.actions));
  const notes = [
    ...battlePlan.notes,
    `Ustanici: držimo ${ctx.held}/${own.length} svojih gradova; napad na ${ctx.attacked.length} slabo branjenih gradova`
      + `${ctx.attacked.length ? ` (${ctx.attacked.slice(0, 5).join(', ')})` : ''}; jaka odbrana, bez napada: ${ctx.tooStrong}.`
  ];
  if (ctx.abandoned.length) notes.push(`Ustanici: bez pojačanja pred nadmoćnim neprijateljem: ${ctx.abandoned.slice(0, 5).join(', ')}.`);
  return { actions: ctx.actions, notes, sectors: [] };
}

export { INSURGENT_RULES, planInsurgentMoves };
