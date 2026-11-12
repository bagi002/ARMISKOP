// Jedinice koje su iz rezervnog sastava presle u aktivni sastav, jedna vest po drzavi (REQ-SW-302).
const UNIT_DETAIL_LIMIT = 12;

function detectActivatedUnits(units, turnNumber) {
  const byState = new Map();
  units.forEach((unit) => byState.set(unit.state.id, [...(byState.get(unit.state.id) ?? []), unit]));
  return [...byState.entries()].map(([stateId, list]) => ({
    key: `units_activated:${stateId}:${turnNumber}`,
    type: 'units_activated',
    category: 'war',
    importance: 30 + Math.min(15, list.length * 3),
    payload: {
      state: list[0].state,
      count: list.length,
      units: list.slice(0, UNIT_DETAIL_LIMIT).map((unit) => ({ id: unit.id, name: unit.name, army: unit.army }))
    }
  }));
}

export { detectActivatedUnits };
