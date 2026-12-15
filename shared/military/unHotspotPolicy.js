import { neighborIndex } from '../map/hexGrid.js';
import { distanceKm, holderOf } from './generalGeometry.js';

// UN zarista (REQ-SW-818, Issue #261): aktivni ratovi, napeti susjedi i gradovi sa rizikom ustanka.
// Svako zariste ima ocjenu i gradove tampon zone u kojima UN drzi snage (samo na teritoriji clanica).

const TENSION_RELATION = -50;
const BUFFER_KM = 80;
const FALLBACK_KM = 200;
const WAR_SCORE = 3;
const MAX_CITIES_PER_HOTSPOT = 3;

function pairKey(left, right) {
  return left < right ? `${left}:${right}` : `${right}:${left}`;
}

function sameBloc(world, left, right) {
  const leftBloc = world.confederationOf?.get(left);
  return leftBloc !== undefined && leftBloc === world.confederationOf?.get(right);
}

// Celije uz zajednicku granicu za svaki par stranih (ne-UN) drzava.
function borderCellsByPair(world) {
  const byPair = new Map();
  for (const [cell, rawHolder] of world.holderByCell) {
    const holder = Number(rawHolder);
    if (holder === world.stateId) continue;
    for (let direction = 0; direction < 6; direction += 1) {
      const next = neighborIndex(world.grid, Number(cell), direction);
      const other = next >= 0 ? holderOf(world, next) : null;
      if (other === null || other === holder || other === world.stateId || sameBloc(world, holder, other)) continue;
      const key = pairKey(holder, other);
      if (!byPair.has(key)) byPair.set(key, { states: [Math.min(holder, other), Math.max(holder, other)], cells: new Set() });
      byPair.get(key).cells.add(Number(cell));
    }
  }
  return byPair;
}

function warPairs(world) {
  const pairs = new Set();
  Object.entries(world.relations?.enemies ?? {}).forEach(([stateId, enemies]) => {
    (enemies ?? []).forEach((enemyId) => {
      if (Number(stateId) !== world.stateId && Number(enemyId) !== world.stateId) pairs.add(pairKey(Number(stateId), Number(enemyId)));
    });
  });
  return pairs;
}

function hostCities(world) {
  return world.cities.filter((city) => world.ownStates.has(holderOf(world, city.cell)));
}

// Gradovi clanica na obje strane granice, najblizi granici prvi; bez grada u pojasu uzima najblizi.
function bufferCities(world, states, cells) {
  const sample = [...cells].filter((_cell, index) => index % 3 === 0);
  const ranked = hostCities(world)
    .filter((city) => states.includes(holderOf(world, city.cell)))
    .map((city) => ({ city, km: Math.min(...sample.map((cell) => distanceKm(world, city.cell, cell))) }))
    .sort((left, right) => left.km - right.km || left.city.id - right.city.id);
  const inside = ranked.filter(({ km }) => km <= BUFFER_KM);
  const chosen = inside.length ? inside : ranked.filter(({ km }) => km <= FALLBACK_KM).slice(0, 1);
  return chosen.slice(0, MAX_CITIES_PER_HOTSPOT).map(({ city }) => city.id);
}

function stateName(world, id) {
  return world.stateNames?.[id] ?? `država #${id}`;
}

function pairHotspots(world) {
  const wars = warPairs(world);
  return [...borderCellsByPair(world)].flatMap(([key, { states, cells }]) => {
    const relation = Number(world.relationOf?.(states[0], states[1]) ?? 0);
    const atWar = wars.has(key);
    if (!atWar && relation > TENSION_RELATION) return [];
    const cityIds = bufferCities(world, states, cells);
    if (!cityIds.length) return [];
    const names = `${stateName(world, states[0])} – ${stateName(world, states[1])}`;
    return [{
      key: `${atWar ? 'war' : 'tension'}:${key}`,
      kind: atWar ? 'war' : 'tension',
      score: atWar ? WAR_SCORE : 1 + Math.min(1, (TENSION_RELATION - relation) / 50),
      label: atWar ? `rat ${names}` : `napetost ${names} (odnos ${Math.round(relation)})`,
      cityIds
    }];
  });
}

function uprisingHotspots(world) {
  const hosts = new Set(hostCities(world).map((city) => city.id));
  return (world.unRiskCities ?? []).filter((risk) => hosts.has(Number(risk.cityId))).map((risk) => ({
    key: `uprising:${risk.cityId}`,
    kind: 'uprising',
    score: 1 + Math.min(1, Math.max(0, (Number(risk.sharePercent) - 35) / 65)),
    label: `rizik ustanka ${risk.label} (${Math.round(Number(risk.sharePercent))}%)`,
    cityIds: [Number(risk.cityId)]
  }));
}

function planUnHotspots(world) {
  return [...pairHotspots(world), ...uprisingHotspots(world)]
    .sort((left, right) => right.score - left.score || left.key.localeCompare(right.key));
}

export { planUnHotspots, TENSION_RELATION };
