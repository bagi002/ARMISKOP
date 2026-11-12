// Vojne vesti iz snimka: arsenal po kategorijama, nove i rasformirane vojske, lideri kategorija (REQ-SW-277).
const ARSENAL_MIN_UNITS = 5;
const ARSENAL_PERCENT = 0.2;

function event(turnNumber, type, subject, category, importance, payload) {
  return { key: `${type}:${subject}:${turnNumber}`, type, category, importance, payload };
}

function quantity(arsenal, category) {
  return Number(arsenal?.[category]?.quantity ?? 0);
}

function arsenalCategories(...arsenals) {
  return [...new Set(arsenals.flatMap((arsenal) => Object.keys(arsenal ?? {})))].sort();
}

function arsenalMoves(prevArsenal, arsenal) {
  const gains = [];
  const losses = [];
  arsenalCategories(prevArsenal, arsenal).forEach((category) => {
    const before = quantity(prevArsenal, category);
    const after = quantity(arsenal, category);
    const threshold = Math.max(ARSENAL_MIN_UNITS, before * ARSENAL_PERCENT);
    const move = { category, before, after, delta: after - before };
    if ((before === 0 && after > 0) || after - before >= threshold) gains.push(move);
    else if ((after === 0 && before > 0) || before - after >= threshold) losses.push(move);
  });
  return { gains, losses };
}

function detectStateMilitary(prev, state, id, turnNumber) {
  if (!prev.arsenal || !state.arsenal) return [];
  const ref = { id: Number(id), name: state.name };
  const events = [];
  const { gains, losses } = arsenalMoves(prev.arsenal, state.arsenal);
  if (gains.length) {
    events.push(event(turnNumber, 'arsenal_buildup', id, 'war', 35 + Math.min(15, gains.length * 5), { state: ref, moves: gains }));
  }
  if (losses.length) {
    events.push(event(turnNumber, 'arsenal_losses', id, 'war', 40 + Math.min(15, losses.length * 5), { state: ref, moves: losses }));
  }
  const armyDelta = Number(state.armyCount) - Number(prev.armyCount);
  if (Number.isFinite(armyDelta) && armyDelta !== 0) {
    events.push(event(turnNumber, armyDelta > 0 ? 'army_formed' : 'army_disbanded', id, 'war', armyDelta > 0 ? 35 : 30, {
      state: ref, previous: prev.armyCount, value: state.armyCount, delta: armyDelta
    }));
  }
  return events;
}

function categoryLeader(states, category) {
  return Object.entries(states)
    .filter(([, state]) => Number(state.arsenal?.[category]?.points) > 0)
    .sort(([idA, a], [idB, b]) => b.arsenal[category].points - a.arsenal[category].points || Number(idA) - Number(idB))[0] ?? null;
}

function detectCategoryLeaders(prev, next, turnNumber) {
  return arsenalCategories(...Object.values(next.states).map((state) => state.arsenal)).flatMap((category) => {
    const before = categoryLeader(prev.states, category);
    const after = categoryLeader(next.states, category);
    if (!before || !after || before[0] === after[0]) return [];
    return [event(turnNumber, 'category_leader', category, 'record', 45, {
      category,
      state: { id: Number(after[0]), name: after[1].name },
      previous: { id: Number(before[0]), name: next.states[before[0]]?.name ?? before[1].name },
      quantity: quantity(after[1].arsenal, category),
      points: after[1].arsenal[category].points
    })];
  });
}

function detectMilitaryChanges(prev, next, turnNumber) {
  const hasArsenal = Object.values(prev.states).some((state) => state.arsenal);
  if (!hasArsenal) return [];
  const stateEvents = Object.entries(next.states)
    .filter(([id]) => prev.states[id])
    .flatMap(([id, state]) => detectStateMilitary(prev.states[id], state, id, turnNumber));
  return [...stateEvents, ...detectCategoryLeaders(prev, next, turnNumber)];
}

export { detectMilitaryChanges };
