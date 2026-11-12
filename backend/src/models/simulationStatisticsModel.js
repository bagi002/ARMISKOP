function addCategory(target, category, quantity, points) {
  const bucket = target[category] ?? { quantity: 0, points: 0 };
  target[category] = { quantity: bucket.quantity + quantity, points: bucket.points + points };
}

function mergeCategories(target, source) {
  Object.entries(source).forEach(([category, bucket]) => addCategory(target, category, bucket.quantity, bucket.points));
}

function sumPoints(categories) {
  return Object.values(categories).reduce((sum, bucket) => sum + bucket.points, 0);
}

// Vojske: poeni i kategorije iz redova (army_id, category, quantity, points).
function buildArmySnapshots(armyRows, weaponRows) {
  const byArmy = new Map(armyRows.map((row) => [Number(row.id), { armyId: Number(row.id), stateId: Number(row.state_id), categories: {} }]));
  weaponRows.forEach((row) => {
    const army = byArmy.get(Number(row.army_id));
    if (army && row.category) addCategory(army.categories, row.category, Number(row.quantity ?? 0), Number(row.points ?? 0));
  });
  return [...byArmy.values()].map((army) => ({ ...army, points: sumPoints(army.categories) }));
}

// Drzave: konfederacija dobija teritoriju, stanovnike i vojsku clanica (kao na ostalim stranicama).
function buildStateSnapshots(stateRows, populationRows, armySnapshots, membershipRows) {
  const populationByState = new Map(populationRows.map((row) => [Number(row.state_id), Number(row.population ?? 0)]));
  const own = new Map(stateRows.map((row) => [Number(row.id), {
    stateId: Number(row.id),
    isConfederation: Number(row.is_confederation) === 1,
    territory: Number(row.territories ?? 0),
    population: populationByState.get(Number(row.id)) ?? 0,
    budget: Number(row.starting_budget ?? 0),
    categories: {}
  }]));
  armySnapshots.forEach((army) => {
    const state = own.get(army.stateId);
    if (state) mergeCategories(state.categories, army.categories);
  });

  const membersByConfederation = new Map();
  membershipRows.forEach((row) => {
    const key = Number(row.confederation_state_id);
    if (!membersByConfederation.has(key)) membersByConfederation.set(key, []);
    membersByConfederation.get(key).push(Number(row.member_state_id));
  });

  return [...own.values()].map((state) => {
    if (!state.isConfederation) return { ...state, armyPoints: sumPoints(state.categories) };
    const members = (membersByConfederation.get(state.stateId) ?? []).map((id) => own.get(id)).filter(Boolean);
    const categories = { ...state.categories };
    members.forEach((member) => mergeCategories(categories, member.categories));
    return {
      ...state,
      memberIds: members.map((member) => member.stateId),
      territory: members.reduce((sum, member) => sum + member.territory, 0),
      population: members.reduce((sum, member) => sum + member.population, 0),
      categories,
      armyPoints: sumPoints(categories)
    };
  });
}

function parseCategoryStats(value) {
  try {
    const parsed = JSON.parse(value ?? '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export { buildArmySnapshots, buildStateSnapshots, parseCategoryStats };
