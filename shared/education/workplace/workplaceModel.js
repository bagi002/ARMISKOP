// Radno mjesto (REQ-SW-1592). Jedno po inženjeru; vrste su u workplaceTypes.js.
// Mjesto: { type, id, key, name, cityId, stateId, level, capacity (null = bez ograničenja),
//   profession (null = struka nije važna), isOccupied, data (podaci vrste za procjenu zarade) }.
const FACTORY_TYPE = 'factory';

const placeKey = (type, id) => `${type}:${id}`;

function createPlace({ type, id, name = '', cityId = null, stateId, level = 1, capacity = null, profession = null, isOccupied = false, data = {} }) {
  return { type, id, key: placeKey(type, id), name, cityId, stateId, level, capacity, profession, isOccupied, data };
}

// Fabrika se pamti u factoryId (postojeća kolona), ostale vrste u workplaceType i workplaceId.
function placeKeyOf(engineer) {
  if (engineer.factoryId !== null && engineer.factoryId !== undefined) return placeKey(FACTORY_TYPE, engineer.factoryId);
  return engineer.workplaceType ? placeKey(engineer.workplaceType, engineer.workplaceId) : null;
}

function assignPlace(engineer, place) {
  const isFactory = place.type === FACTORY_TYPE;
  engineer.factoryId = isFactory ? place.id : null;
  engineer.workplaceType = isFactory ? null : place.type;
  engineer.workplaceId = isFactory ? null : place.id;
  engineer.workStateId = place.stateId;
}

function leavePlace(engineer) {
  engineer.factoryId = null;
  engineer.workplaceType = null;
  engineer.workplaceId = null;
}

// Redosljed biranja: viši nivo, zatim duži staž (raniji potez diplome), zatim ID.
function compareEngineerPriority(left, right) {
  return right.level - left.level || left.graduatedTurn - right.graduatedTurn || left.id - right.id;
}

// Kad mjesto izgubi nivo, višak po najnižem nivou traži novi posao (obrnut redoslijed biranja).
function resolveExcessEngineers(places, engineers) {
  const limited = new Map(places.filter((place) => place.capacity !== null && !place.isOccupied).map((place) => [place.key, place]));
  if (limited.size === 0) return [];
  const members = new Map();
  engineers.forEach((engineer) => {
    const key = placeKeyOf(engineer);
    if (!limited.has(key)) return;
    members.set(key, [...(members.get(key) ?? []), engineer]);
  });
  return [...members].flatMap(([key, list]) => list.sort(compareEngineerPriority).slice(Math.max(0, limited.get(key).capacity)));
}

export {
  FACTORY_TYPE,
  assignPlace,
  compareEngineerPriority,
  createPlace,
  leavePlace,
  placeKey,
  placeKeyOf,
  resolveExcessEngineers
};
