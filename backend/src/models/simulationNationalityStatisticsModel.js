function addCount(target, nationalityId, count) {
  if (count <= 0) return;
  target.set(nationalityId, (target.get(nationalityId) ?? 0) + count);
}

// Sastav po nacionalnosti za snimak poteza: Map(stateId -> Map(nationalityId -> broj)); konfederacija = zbir clanica.
function buildStateNationalitySnapshots(stateRows, compositionRows, membershipRows) {
  const own = new Map(stateRows.map((row) => [Number(row.id), new Map()]));
  compositionRows.forEach((row) => {
    const composition = own.get(Number(row.state_id));
    if (composition) addCount(composition, Number(row.nationality_state_id), Number(row.population ?? 0));
  });

  const snapshots = new Map(own);
  stateRows.filter((row) => Number(row.is_confederation) === 1).forEach((row) => {
    const merged = new Map();
    membershipRows
      .filter((membership) => Number(membership.confederation_state_id) === Number(row.id))
      .forEach((membership) => {
        (own.get(Number(membership.member_state_id)) ?? new Map()).forEach((count, nationalityId) => addCount(merged, nationalityId, count));
      });
    snapshots.set(Number(row.id), merged);
  });
  return snapshots;
}

// Redovi snimka -> Map(stateId -> Map(turnNumber -> { nationalityId: broj })).
function groupNationalityTurnRows(rows) {
  const byState = new Map();
  rows.forEach((row) => {
    const stateId = Number(row.state_id);
    const turnNumber = Number(row.turn_number);
    if (!byState.has(stateId)) byState.set(stateId, new Map());
    const turns = byState.get(stateId);
    if (!turns.has(turnNumber)) turns.set(turnNumber, {});
    turns.get(turnNumber)[Number(row.nationality_state_id)] = Number(row.population);
  });
  return byState;
}

function listNationalityStates(rows) {
  const byId = new Map();
  rows.forEach((row) => {
    const id = Number(row.nationality_state_id);
    if (!byId.has(id)) byId.set(id, { id, name: row.nationality_name ?? `Drzava #${id}`, color: row.nationality_color ?? null });
  });
  return [...byId.values()].sort((left, right) => left.name.localeCompare(right.name, 'sr'));
}

export { buildStateNationalitySnapshots, groupNationalityTurnRows, listNationalityStates };
