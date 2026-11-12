// Trziste naoruzanja: nestasice, lideri kategorija, sirenje kompanija, skok cena i najveca isporuka (REQ-SW-282).
const PRICE_SURGE_PERCENT = 15;

function event(turnNumber, type, subject, importance, payload) {
  return { key: `${type}:${subject}:${turnNumber}`, type, category: 'industry', importance, payload };
}

function companyRef(id, industry) {
  return { id: Number(id), name: industry.companies?.[id]?.name ?? '' };
}

// Nestasica: narudzbe na cekanju vece od zaliha i kapaciteta jednog poteza.
function isShortage(entry) {
  return Boolean(entry) && entry.backlog > 0 && entry.backlog > entry.stock + entry.capacity;
}

function detectMarket(before, after, turnNumber) {
  if (!before.market || !after.market) return [];
  return Object.entries(after.market).flatMap(([category, entry]) => {
    const old = before.market[category];
    if (!old) return [];
    const events = [];
    if (isShortage(entry) && !isShortage(old)) {
      events.push(event(turnNumber, 'market_shortage', category, 40, { category, backlog: entry.backlog, stock: entry.stock, capacity: entry.capacity }));
    }
    if (old.avgPrice > 0 && entry.avgPrice > 0) {
      const percent = Math.round(((entry.avgPrice - old.avgPrice) / old.avgPrice) * 100);
      if (percent >= PRICE_SURGE_PERCENT) {
        events.push(event(turnNumber, 'price_surge', category, 35, { category, previous: old.avgPrice, value: entry.avgPrice, percent }));
      }
    }
    return events;
  });
}

function categoryLeaders(lines) {
  const leaders = {};
  Object.entries(lines ?? {}).forEach(([companyId, categories]) => {
    Object.entries(categories).forEach(([category, capacity]) => {
      const current = leaders[category];
      if (!current || capacity > current.capacity || (capacity === current.capacity && Number(companyId) < Number(current.companyId))) {
        leaders[category] = { companyId, capacity };
      }
    });
  });
  return leaders;
}

function detectLeaders(before, after, turnNumber) {
  if (!before.lines || !after.lines) return [];
  const oldLeaders = categoryLeaders(before.lines);
  return Object.entries(categoryLeaders(after.lines)).flatMap(([category, leader]) => {
    const old = oldLeaders[category];
    if (!old || old.companyId === leader.companyId) return [];
    return [event(turnNumber, 'market_leader', category, 40, {
      category, company: companyRef(leader.companyId, after), previous: companyRef(old.companyId, after.companies?.[old.companyId] ? after : before),
      capacity: leader.capacity
    })];
  });
}

// Postojeca kompanija pocinje proizvodnju u kategoriji u kojoj ranije nije imala liniju.
function detectExpansion(before, after, turnNumber) {
  if (!before.lines || !after.lines) return [];
  return Object.entries(after.lines).flatMap(([companyId, categories]) => {
    if (!before.lines[companyId] && !before.companies?.[companyId]) return [];
    const known = Object.keys(before.lines[companyId] ?? {});
    const added = Object.keys(categories).filter((category) => !known.includes(category));
    if (!added.length) return [];
    return [event(turnNumber, 'company_expansion', companyId, 35, { company: companyRef(companyId, after), categories: added })];
  });
}

function detectDelivery(delivery, turnNumber) {
  if (!delivery) return [];
  return [event(turnNumber, 'biggest_delivery', 'world', 25, delivery)];
}

function detectMarketChanges(prev, next, delivery, turnNumber) {
  const before = prev?.industry;
  const after = next?.industry;
  if (!before?.companies || !after?.companies) return [];
  return [
    ...detectMarket(before, after, turnNumber),
    ...detectLeaders(before, after, turnNumber),
    ...detectExpansion(before, after, turnNumber),
    ...detectDelivery(delivery, turnNumber)
  ];
}

export { detectMarketChanges };
