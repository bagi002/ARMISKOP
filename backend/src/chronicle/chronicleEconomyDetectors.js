// Ekonomske serije i rekordi: kriza budzeta, pad prihoda, prezaduzenost, migracije, svetski rekordi (REQ-SW-284).
const CRISIS_TURNS = 3;
const DECLINE_TURNS = 3;
const MIGRATION_MIN = 5000;
const MIGRATION_SHARE = 0.02;
const RECORD_STEPS = [1, 2, 5];

function event(turnNumber, type, subject, category, importance, payload) {
  return { key: `${type}:${subject}:${turnNumber}`, type, category, importance, payload };
}

function ref(id, state) {
  return { id: Number(id), name: state?.name ?? '' };
}

function detectStreaks(next, turnNumber) {
  return Object.entries(next.states).flatMap(([id, state]) => [
    ...(state.negativeBudgetTurns === CRISIS_TURNS
      ? [event(turnNumber, 'budget_crisis', id, 'economy', 55, { state: ref(id, state), value: state.budget, turns: CRISIS_TURNS })]
      : []),
    ...(state.incomeDeclineTurns === DECLINE_TURNS
      ? [event(turnNumber, 'income_decline', id, 'economy', 40, { state: ref(id, state), value: state.income, turns: DECLINE_TURNS })]
      : [])
  ]);
}

// Dug je prevelik kada premasi ono sto drzava ima u kasi i zaradi u jednom potezu.
function isOverindebted(debt, state) {
  if (!(debt > 0) || !state) return false;
  return debt > Math.max(0, Number(state.budget) || 0) + Math.max(0, Number(state.income) || 0);
}

function detectDebt(prev, next, turnNumber) {
  const before = prev.politics?.debts;
  const after = next.politics?.debts;
  if (!before || !after) return [];
  return Object.entries(after)
    .filter(([id, debt]) => next.states[id] && prev.states[id] && isOverindebted(debt, next.states[id]) && !isOverindebted(before[id] ?? 0, prev.states[id]))
    .map(([id, debt]) => event(turnNumber, 'overindebted', id, 'economy', 45, {
      state: ref(id, next.states[id]), amount: debt, budget: next.states[id].budget, income: next.states[id].income
    }));
}

function citiesByState(cities) {
  const map = new Map();
  Object.entries(cities ?? {}).forEach(([id, city]) => {
    const entry = map.get(String(city.stateId)) ?? { ids: [], foreign: 0, known: true };
    entry.ids.push(id);
    if (Number.isFinite(city.foreign)) entry.foreign += city.foreign; else entry.known = false;
    map.set(String(city.stateId), entry);
  });
  return map;
}

// Najveca promena stranog stanovnistva; drzave kojima su se menjali gradovi se preskacu.
function detectMigration(prev, next, turnNumber) {
  const before = citiesByState(prev.cities);
  const after = citiesByState(next.cities);
  const candidates = Object.keys(next.states).flatMap((id) => {
    const a = before.get(id);
    const b = after.get(id);
    if (!a || !b || !a.known || !b.known || a.ids.join(',') !== b.ids.join(',')) return [];
    const delta = b.foreign - a.foreign;
    const threshold = Math.max(MIGRATION_MIN, (Number(next.states[id].population) || 0) * MIGRATION_SHARE);
    return Math.abs(delta) >= threshold ? [{ id, delta, previous: a.foreign, value: b.foreign }] : [];
  });
  const top = candidates.sort((x, y) => Math.abs(y.delta) - Math.abs(x.delta) || Number(x.id) - Number(y.id))[0];
  if (!top) return [];
  return [event(turnNumber, 'migration_wave', top.id, 'economy', 35, {
    state: ref(top.id, next.states[top.id]), delta: top.delta, previous: top.previous, value: top.value, direction: top.delta > 0 ? 'in' : 'out'
  })];
}

function milestone(value) {
  if (!(value > 0)) return 0;
  const power = 10 ** Math.floor(Math.log10(value));
  return RECORD_STEPS.map((step) => step * power).filter((step) => step <= value).pop() ?? power;
}

// Rekord svih vremena se objavljuje kada svetski maksimum predje novu okruglu granicu (1, 2, 5 x 10^n).
function detectWorldRecords(prev, next, turnNumber) {
  const before = prev.world?.records;
  if (!before) return [];
  return Object.entries(next.world.records ?? {}).flatMap(([metric, record]) => {
    const known = before[metric];
    if (!Number.isFinite(known) || !Number.isFinite(record) || record <= known) return [];
    const level = milestone(record);
    if (level <= milestone(known)) return [];
    const [holderId, holder] = Object.entries(next.states).find(([, state]) => state[metric] === record) ?? [];
    if (!holderId) return [];
    return [event(turnNumber, 'world_record', metric, 'record', 40, { metric, state: ref(holderId, holder), value: record, milestone: level })];
  });
}

function detectEducation(prev, next, turnNumber) {
  const before = prev.education;
  const after = next.education;
  if (!before || !after) return [];
  const events = [];
  if (after.topEngineer && before.topEngineer && after.topEngineer.level > before.topEngineer.level) {
    events.push(event(turnNumber, 'engineer_record', after.topEngineer.level, 'record', 35, { engineer: after.topEngineer, previous: before.topEngineer.level }));
  }
  Object.entries(after.universities ?? {}).forEach(([id, university]) => {
    const old = before.universities?.[id];
    if (!old || Math.floor(university.level / 5) <= Math.floor(old.level / 5)) return;
    events.push(event(turnNumber, 'university_milestone', id, 'economy', 30, {
      university: { id: Number(id), name: university.name }, city: university.city,
      state: ref(university.stateId, next.states[university.stateId] ?? { name: next.stateNames?.[university.stateId] }),
      level: Math.floor(university.level / 5) * 5
    }));
  });
  return events;
}

function detectEconomyChanges(prev, next, turnNumber) {
  if (!prev?.states || !next?.states) return [];
  return [
    ...detectStreaks(next, turnNumber),
    ...detectDebt(prev, next, turnNumber),
    ...detectMigration(prev, next, turnNumber),
    ...detectWorldRecords(prev, next, turnNumber),
    ...detectEducation(prev, next, turnNumber)
  ];
}

export { detectEconomyChanges };
