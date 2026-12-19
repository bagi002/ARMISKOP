// Javne vijesti ne otkrivaju vladu u egzilu (REQ-SW-1160): jačanje njene vojske postaje neutralna vijest o
// području na kome djeluje, a ostale vojne vijesti o njoj se ne objavljuju.
const GROWTH_KINDS = { arsenal_buildup: 'smuggling', army_formed: 'groups', units_activated: 'groups', army_growth: 'groups' };
const HIDDEN_TYPES = new Set(['arsenal_losses', 'army_disbanded', 'army_decline', 'category_leader']);
const ARMY_METRIC_TYPES = new Set(['turn_top_growth', 'leader_change']);
const CITY_LIMIT = 3;

// Vlada u egzilu: država iz snimka bez ijedne ćelije mape, a nije pripojena; partija bez mape nema egzil.
function resolveSnapshotExileIds(snapshot) {
  if (!snapshot?.states || !Array.isArray(snapshot.controlledStateIds)) return new Set();
  const controlled = new Set(snapshot.controlledStateIds.map(Number));
  const unified = new Set((snapshot.unifiedStateIds ?? []).map(Number));
  return new Set(Object.keys(snapshot.states).map(Number).filter((id) => !controlled.has(id) && !unified.has(id)));
}

// Područje djelovanja: države koje drže okupirane gradove vlade u egzilu i nekoliko tih gradova.
function exileArea(stateId, snapshot) {
  const cities = Object.values(snapshot.cities ?? {})
    .filter((city) => Number(city.occupiedFromStateId) === stateId && Number(city.stateId) !== stateId)
    .sort((a, b) => (b.population ?? 0) - (a.population ?? 0) || String(a.name).localeCompare(String(b.name)));
  const hostIds = [...new Set(cities.map((city) => Number(city.stateId)))].sort((a, b) => a - b);
  return {
    hosts: hostIds.map((id) => ({ id, name: snapshot.stateNames?.[id] ?? snapshot.states?.[id]?.name ?? '' })),
    cities: cities.slice(0, CITY_LIMIT).map((city) => city.name)
  };
}

function subjectIds(event) {
  return [event.payload?.state?.id, event.payload?.previous?.id].filter((id) => id !== undefined && id !== null).map(Number);
}

function isMilitaryEvent(event) {
  if (GROWTH_KINDS[event.type] || HIDDEN_TYPES.has(event.type)) return true;
  return ARMY_METRIC_TYPES.has(event.type) && event.payload?.metric === 'armyPoints';
}

function areaKey(area) {
  return area.hosts.map((host) => host.id).join('-') || 'okupirano';
}

function neutralEvent(area, kinds, turnNumber) {
  return {
    key: `armed_groups_sighted:${areaKey(area)}:${turnNumber}`,
    type: 'armed_groups_sighted',
    category: 'war',
    importance: 35,
    payload: { hosts: area.hosts, cities: area.cities, smuggling: kinds.has('smuggling'), groups: kinds.has('groups') }
  };
}

function mergeArea(target, area) {
  if (!target) return { area: { hosts: area.hosts, cities: area.cities }, kinds: new Set() };
  const cities = [...new Set([...target.area.cities, ...area.cities])].slice(0, CITY_LIMIT);
  return { ...target, area: { ...target.area, cities } };
}

function neutralizeExileMilitaryEvents(events, snapshot, turnNumber) {
  const exileIds = resolveSnapshotExileIds(snapshot);
  if (!exileIds.size) return events;
  const areas = new Map();
  const kept = events.filter((event) => {
    if (!isMilitaryEvent(event) || !subjectIds(event).some((id) => exileIds.has(id))) return true;
    const stateId = Number(event.payload?.state?.id);
    const kind = GROWTH_KINDS[event.type];
    if (!kind || !exileIds.has(stateId)) return false;
    const area = exileArea(stateId, snapshot);
    const key = areaKey(area);
    const entry = mergeArea(areas.get(key), area);
    entry.kinds.add(kind);
    areas.set(key, entry);
    return false;
  });
  return [...kept, ...[...areas.values()].map(({ area, kinds }) => neutralEvent(area, kinds, turnNumber))];
}

export { neutralizeExileMilitaryEvents, resolveSnapshotExileIds };
