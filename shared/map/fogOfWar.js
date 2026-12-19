import { createDomainContext } from './domainContext.js';
import { createHexGrid } from './hexGrid.js';
import { resolveCommandStateId } from '../diplomacy/alliedDeploymentPolicy.js';
import { hideUnspottedGuerrillas } from './guerrillaFog.js';

// Magla rata (REQ-SW-616): igrac u SP/MP (bez GM alata) vidi svoju teritoriju i pojas oko nje, okolinu svojih
// jedinica i vazduhoplovnih baza i zone bitaka u kojima ucestvuje. Granice drzava i gradovi su poznati;
// tudje jedinice, baze i bitke van vidljivih celija se ne salju i ne crtaju. Udaljenost je u koracima heksa po kopnu.
const FOG_VISION = Object.freeze({ territory: 2, unit: 3, airBase: 5, battle: 1 });

// Saveznicka porodica: moje drzave, njihova konfederacija i sve njene clanice.
function resolveAlliedStateIds(states, ownIds) {
  const own = new Set([...(ownIds ?? [])].map(Number));
  const confederations = new Set();
  for (const state of states ?? []) {
    if (!own.has(Number(state.id))) continue;
    if (state.isConfederation) confederations.add(Number(state.id));
    if (state.confederationId !== null && state.confederationId !== undefined) confederations.add(Number(state.confederationId));
  }
  const allied = new Set(own);
  for (const state of states ?? []) {
    if (confederations.has(Number(state.id)) || confederations.has(Number(state.confederationId))) allied.add(Number(state.id));
  }
  return allied;
}

// Jedinica koju moja strana posjeduje ili je poslala savezniku (REQ-SW-937).
function isAlliedUnit(unit, allied) {
  return allied.has(Number(unit.stateId)) || allied.has(resolveCommandStateId(unit));
}

function isAlliedBattle(battle, allied) {
  return allied.has(Number(battle.attackerStateId)) || allied.has(Number(battle.defenderStateId));
}

// Visestruki BFS: svaki izvor nosi svoj domet; celija je vidljiva kada je neki izvor dosegne.
function spreadVision(domain, sources) {
  const reach = new Int32Array(domain.count).fill(-1);
  const queue = [];
  for (const [local, range] of sources) {
    if (local === undefined || reach[local] >= range) continue;
    reach[local] = range;
    queue.push(local);
  }
  for (let head = 0; head < queue.length; head += 1) {
    const local = queue[head];
    const next = reach[local] - 1;
    if (next < 0) continue;
    for (let direction = 0; direction < 6; direction += 1) {
      const neighbor = domain.neighbors[local * 6 + direction];
      if (neighbor < 0 || reach[neighbor] >= next) continue;
      reach[neighbor] = next;
      queue.push(neighbor);
    }
  }
  const visible = new Set();
  reach.forEach((value, local) => value >= 0 && visible.add(Number(domain.cells[local])));
  return visible;
}

// holders: drzalac po lokalnoj celiji kopna (vec sa napretkom bitaka).
function computeVisibleCells({ map, holders, alliedIds, units = [], airBases = [], battles = [] }) {
  const domain = createDomainContext(createHexGrid(map.cols, map.rows), map.landCells.map(Number));
  const localOf = (cell) => (cell === null || cell === undefined ? undefined : domain.localByCell.get(Number(cell)));
  const sources = [];
  holders.forEach((holder, local) => alliedIds.has(Number(holder)) && sources.push([local, FOG_VISION.territory]));
  units.filter((unit) => isAlliedUnit(unit, alliedIds)).forEach((unit) => sources.push([localOf(unit.cell), FOG_VISION.unit]));
  airBases.filter((base) => alliedIds.has(Number(base.stateId))).forEach((base) => sources.push([localOf(base.cell), FOG_VISION.airBase]));
  for (const battle of battles.filter((entry) => isAlliedBattle(entry, alliedIds))) {
    for (const cell of [...(battle.targetCells ?? []), ...(battle.backlineCells ?? [])]) sources.push([localOf(cell), FOG_VISION.battle]);
  }
  return spreadVision(domain, sources);
}

function battleCells(battle) {
  const cells = [battle.centerCell, ...(battle.targetCells ?? []), ...(battle.backlineCells ?? [])];
  return cells.filter((cell) => cell !== null && cell !== undefined).map(Number);
}

// Tudja jedinica ostaje kada joj je celija vidljiva; formacija (bez celije) kada joj ostane bar jedna jedinica.
function filterUnitsByVision(units, alliedIds, visible) {
  const kept = new Set(units.filter((unit) => isAlliedUnit(unit, alliedIds)
    || (unit.cell !== null && unit.cell !== undefined && visible.has(Number(unit.cell)))).map((unit) => unit.id));
  const byId = new Map(units.map((unit) => [unit.id, unit]));
  for (const id of [...kept]) {
    for (let parent = byId.get(byId.get(id)?.parentId); parent && !kept.has(parent.id); parent = byId.get(parent.parentId)) kept.add(parent.id);
  }
  // Protivnik vidi samo oznaku primaoca, ne i ko je jedinicu poslao.
  return units.filter((unit) => kept.has(unit.id))
    .map((unit) => (unit.deployment && !isAlliedUnit(unit, alliedIds) ? { ...unit, deployment: null } : unit));
}

// Zapis mape za igraca: jedinice, baze i bitke kroz maglu i lista vidljivih celija za crtanje magle.
// sponsoredIds: vlade u egzilu koje su moje drzave osnovale ili sponzorisale - vide se kao saveznik (REQ-SW-803).
// Tudja gerila se uz vidokrug vidi samo iz neposredne blizine (REQ-SW-1150).
function applyFogOfWar({ map, holders, states, ownIds, sponsoredIds = [], units = [], airBases = [], battles = [] }) {
  const alliedIds = resolveAlliedStateIds(states, ownIds);
  for (const id of sponsoredIds ?? []) alliedIds.add(Number(id));
  const visible = computeVisibleCells({ map, holders, alliedIds, units, airBases, battles });
  const spotted = hideUnspottedGuerrillas({
    map,
    units,
    isAllied: (unit) => isAlliedUnit(unit, alliedIds),
    alliedBattleIds: battles.filter((battle) => isAlliedBattle(battle, alliedIds)).map((battle) => battle.id)
  });
  return {
    units: filterUnitsByVision(spotted, alliedIds, visible),
    airBases: airBases.filter((base) => alliedIds.has(Number(base.stateId)) || visible.has(Number(base.cell))),
    battles: battles.filter((battle) => isAlliedBattle(battle, alliedIds) || battleCells(battle).some((cell) => visible.has(cell))),
    fog: { visibleCells: [...visible].sort((left, right) => left - right) }
  };
}

export { FOG_VISION, applyFogOfWar, computeVisibleCells, resolveAlliedStateIds };
