// Vesti o pojedinacnim fabrikama: izgradnja i zatvaranje (REQ-SW-278, REQ-SW-279).
const LIST_LIMIT = 5;

function factoryRef(id, factory, snapshot) {
  return {
    id: Number(id),
    name: factory.name,
    level: factory.level,
    city: { id: Number(factory.cityId), name: snapshot.cities?.[factory.cityId]?.name ?? '' }
  };
}

function groupByState(entries, snapshot) {
  const groups = new Map();
  entries.forEach(({ stateId, factory }) => {
    if (!groups.has(stateId)) groups.set(stateId, []);
    groups.get(stateId).push(factory);
  });
  return [...groups.entries()].map(([stateId, factories]) => ({
    state: { id: Number(stateId), name: snapshot.stateNames?.[stateId] ?? '' },
    factories: factories.sort((a, b) => b.level - a.level || a.id - b.id)
  }));
}

function stateEvents(groups, type, importance, turnNumber) {
  return groups.map(({ state, factories }) => ({
    key: `${type}:${state.id}:${turnNumber}`,
    type,
    category: 'industry',
    importance: importance + Math.min(10, (factories.length - 1) * 3),
    payload: { state, count: factories.length, factories: factories.slice(0, LIST_LIMIT) }
  }));
}

function detectFactoryChanges(prev, next, turnNumber) {
  if (!prev?.factories || !next?.factories) return [];
  const built = [];
  const closed = [];
  Object.entries(next.factories).forEach(([id, factory]) => {
    if (!prev.factories[id]) built.push({ stateId: factory.stateId, factory: factoryRef(id, factory, next) });
  });
  Object.entries(prev.factories).forEach(([id, factory]) => {
    if (!next.factories[id]) closed.push({ stateId: factory.stateId, factory: factoryRef(id, factory, prev) });
  });
  return [
    ...stateEvents(groupByState(built, next), 'factory_built', 35, turnNumber),
    ...stateEvents(groupByState(closed, prev), 'factory_closed', 35, turnNumber)
  ];
}

// Kredit kompanije: prvo zaduzenje, rast duga za bar 50% ili potpuna otplata.
function detectCompanyCredit(prev, next, turnNumber) {
  const before = prev?.industry?.companies;
  const after = next?.industry?.companies;
  if (!before || !after) return [];
  return Object.entries(after).flatMap(([id, company]) => {
    const old = before[id];
    if (!old || old.creditDrawn === undefined || company.creditDrawn === undefined) return [];
    const ref = { id: Number(id), name: company.name };
    const payload = { company: ref, previous: old.creditDrawn, value: company.creditDrawn };
    if (company.creditDrawn > 0 && (old.creditDrawn === 0 || company.creditDrawn >= old.creditDrawn * 1.5)) {
      return [{ key: `company_credit:${id}:${turnNumber}`, type: 'company_credit', category: 'industry', importance: 30, payload }];
    }
    if (old.creditDrawn > 0 && company.creditDrawn === 0) {
      return [{ key: `company_credit_repaid:${id}:${turnNumber}`, type: 'company_credit_repaid', category: 'industry', importance: 25, payload }];
    }
    return [];
  });
}

// Najvece ulaganje u jednu fabriku u zatvorenom potezu; prelazak na visi nivo podize vaznost.
function detectTopFactoryInvestment(top, turnNumber) {
  if (!top) return [];
  const levelUp = top.levelAfter > top.levelBefore;
  return [{
    key: `factory_investment_top:${top.factory.id}:${turnNumber}`,
    type: 'factory_investment_top',
    category: 'industry',
    importance: 30 + Math.min(12, Math.round(Math.log10(Math.max(1, top.amount)) * 2)) + (levelUp ? 5 : 0),
    payload: top
  }];
}

export { detectCompanyCredit, detectFactoryChanges, detectTopFactoryInvestment };
