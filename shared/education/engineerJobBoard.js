import { resolveFactorySkillLevel, resolvePerkPull, resolvePerkSignature } from './engineerPerkEffects.js';
import { emptySkillTotals } from './engineerSkillPolicy.js';
import { compareEngineerPriority, placeKeyOf } from './workplace/workplaceModel.js';
import { resolveWorkplaceType } from './workplace/workplaceTypes.js';

// privlačnost = zarada × napredovanje × sklonost (REQ-SW-1594).
const ADVANCEMENT_PER_LEVEL = 0.03;
const PREFERENCE_BONUS = 1.2;
// Kad mu nijedno mjesto ne donosi ništa, bira veći nivo i manju gužvu (EUR po potezu).
const MIN_EARNINGS_PER_LEVEL = 1;

// Područje tržišta inženjera (REQ-SW-512): konfederacija za državu članicu, inače sama država.
const ownScope = (stateId) => stateId;

// Stanje tržišta: ljudi po mjestu. Okupirana mjesta se ne nude. Ponuda je grupisana po području.
function createJobBoard(places, engineers, scopeOf = ownScope) {
  const placeByKey = new Map(places.map((place) => [place.key, place]));
  const openByScope = new Map();
  places.forEach((place) => {
    if (place.isOccupied) return;
    const scope = scopeOf(place.stateId);
    if (!openByScope.has(scope)) openByScope.set(scope, []);
    openByScope.get(scope).push(place);
  });
  openByScope.forEach((list) => list.sort((left, right) => left.type.localeCompare(right.type) || left.id - right.id));
  const board = { placeByKey, openByScope, occupancy: new Map(), estimates: new Map() };
  engineers.forEach((engineer) => {
    const key = placeKeyOf(engineer);
    if (key !== null && placeByKey.has(key)) addToBoard(board, engineer, key);
  });
  return board;
}

const NOBODY = Object.freeze({ count: 0, levelSums: Object.freeze(emptySkillTotals()) });
const occupancyOf = (board, key) => board.occupancy.get(key) ?? NOBODY;

function changeOccupancy(board, engineer, key, sign) {
  const current = occupancyOf(board, key);
  const levelSums = { ...current.levelSums };
  levelSums[engineer.skill] = Math.max(0, (levelSums[engineer.skill] ?? 0) + sign * resolveFactorySkillLevel(engineer));
  board.occupancy.set(key, { count: Math.max(0, current.count + sign), levelSums });
  board.estimates.delete(areaOf(board.placeByKey.get(key)));
}

// Procjena zavisi samo od ljudi na mjestima istog grada, pa važi dok se tamo niko ne zaposli ili ne ode.
const areaOf = (place) => place.cityId ?? place.key;

// Zarada po mjestu, vještini i nivou pamti se, jer mnogo inženjera dijeli isti par. Struka mijenja ishod samo kad
// mjesto ima struku, a inženjer je van nje.
function estimateEarnings(board, engineer, place, isHere, others) {
  const area = areaOf(place);
  let places = board.estimates.get(area);
  if (!places) board.estimates.set(area, places = new Map());
  let skills = places.get(place.key);
  if (!skills) places.set(place.key, skills = Object.create(null));
  const cache = skills[engineer.skill] ?? (skills[engineer.skill] = new Map());
  const offProfession = place.profession !== null && place.profession !== engineer.profession;
  const slot = (engineer.level * 16 + resolvePerkSignature(engineer)) * 4 + (isHere ? 2 : 0) + (offProfession ? 1 : 0);
  let earnings = cache.get(slot);
  if (earnings === undefined) {
    earnings = resolveWorkplaceType(place.type)
      .estimateEarnings({ place, engineer, others, levelSumsOf: (other) => occupancyOf(board, other).levelSums });
    cache.set(slot, earnings);
  }
  return earnings;
}

const addToBoard = (board, engineer, key) => changeOccupancy(board, engineer, key, 1);
const removeFromBoard = (board, engineer, key) => changeOccupancy(board, engineer, key, -1);

// Vrijednost mjesta za inženjera; onaj ko već radi tu ne računa sebe među ljude koji su već tu.
function resolveAttraction(board, engineer, place) {
  const type = resolveWorkplaceType(place.type);
  const occupancy = occupancyOf(board, place.key);
  const isHere = placeKeyOf(engineer) === place.key;
  const others = isHere
    ? { ...occupancy.levelSums, [engineer.skill]: Math.max(0, (occupancy.levelSums[engineer.skill] ?? 0) - resolveFactorySkillLevel(engineer)) }
    : occupancy.levelSums;
  const earnings = estimateEarnings(board, engineer, place, isHere, others);
  const count = occupancy.count - (isHere ? 1 : 0);
  const floor = (MIN_EARNINGS_PER_LEVEL * place.level) / (1 + count);
  const preferenceMatched = engineer.preference === type.preference;
  const score = Math.max(earnings, floor) * (1 + ADVANCEMENT_PER_LEVEL * place.level) * (preferenceMatched ? PREFERENCE_BONUS : 1)
    * resolvePerkPull(engineer, place.type);
  return { place, earnings, score, preferenceMatched };
}

const isFull = (board, place) => place.capacity !== null && occupancyOf(board, place.key).count >= place.capacity;

// Najprivlačnije slobodno mjesto područja (popunjeno se ne nudi; pri jednakom ostaje prvo po vrsti i ID-u).
function findBestPlace(board, engineer, scopeId, excludeKey = null) {
  let best = null;
  (board.openByScope.get(scopeId) ?? []).forEach((place) => {
    if (place.key === excludeKey || isFull(board, place)) return;
    const offer = resolveAttraction(board, engineer, place);
    if (!best || offer.score > best.score) best = offer;
  });
  return best;
}

function currentAttraction(board, engineer) {
  const place = board.placeByKey.get(placeKeyOf(engineer));
  return place ? resolveAttraction(board, engineer, place) : null;
}

export {
  ADVANCEMENT_PER_LEVEL,
  MIN_EARNINGS_PER_LEVEL,
  PREFERENCE_BONUS,
  addToBoard,
  compareEngineerPriority,
  createJobBoard,
  currentAttraction,
  findBestPlace,
  occupancyOf,
  ownScope,
  removeFromBoard,
  resolveAttraction
};
