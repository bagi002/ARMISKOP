// Vesti o novcu: krediti i pokloni izmedju drzava, trgovina oruzjem i najveca ulaganja poteza (REQ-SW-278, REQ-SW-279).
const LEDGER_TOP = 3;
const MODERNIZATION_BUDGET_SHARE = 0.1;
const INVESTMENT_CATEGORIES = {
  factory_investment: { type: 'factory_investment_leaders', category: 'industry', importance: 30 },
  development_company_investment: { type: 'company_investment_leaders', category: 'industry', importance: 28 },
  science_center_investment: { type: 'science_investment_leaders', category: 'economy', importance: 25 },
  infrastructure_investment: { type: 'infrastructure_investment_leaders', category: 'economy', importance: 25 },
  university_investment: { type: 'university_investment_leaders', category: 'economy', importance: 25 },
  weapon_modernization: { type: 'modernization_leaders', category: 'war', importance: 32 }
};

function scaledImportance(base, amount) {
  return base + Math.min(20, Math.round(Math.log10(Math.max(1, amount)) * 2));
}

function detectTransfers(transfers) {
  return transfers.map((transfer) => ({
    key: `state_${transfer.mode}:${transfer.id}`,
    type: transfer.mode === 'credit' ? 'state_credit' : 'state_grant',
    category: 'economy',
    importance: scaledImportance(transfer.mode === 'credit' ? 35 : 30, transfer.amount),
    payload: transfer
  }));
}

function sumByState(rows) {
  const totals = new Map();
  rows.forEach((row) => {
    const entry = totals.get(row.state.id) ?? { state: row.state, amount: 0 };
    entry.amount += row.amount;
    totals.set(row.state.id, entry);
  });
  return [...totals.values()].sort((a, b) => b.amount - a.amount || a.state.id - b.state.id);
}

// Modernizacija je vest samo kada najveci ulagac potrosi bar 10% budzeta sa pocetka poteza.
function significantModernization(top, prev) {
  const budget = Number(prev?.states?.[top.state.id]?.budget);
  return !(budget > 0) || top.amount >= budget * MODERNIZATION_BUDGET_SHARE;
}

function investmentEvent(turnNumber, config, entries) {
  const [top] = entries;
  return {
    key: `${config.type}:${turnNumber}`,
    type: config.type,
    category: config.category,
    importance: scaledImportance(config.importance, top.amount),
    payload: { state: top.state, amount: top.amount, total: entries.reduce((sum, entry) => sum + entry.amount, 0), count: entries.length }
  };
}

// Za svaku vrstu ulaganja objavljuje se samo najvece ulaganje poteza.
function detectLedger(prev, ledger, turnNumber) {
  const events = Object.entries(INVESTMENT_CATEGORIES).flatMap(([ledgerCategory, config]) => {
    const entries = sumByState(ledger.filter((row) => row.category === ledgerCategory));
    if (!entries.length) return [];
    if (ledgerCategory === 'weapon_modernization' && !significantModernization(entries[0], prev)) return [];
    return [investmentEvent(turnNumber, config, entries)];
  });
  const buyers = sumByState(ledger.filter((row) => row.category === 'weapon_purchase'));
  const sellers = sumByState(ledger.filter((row) => row.category === 'weapon_sale'));
  if (buyers.length || sellers.length) {
    const total = (buyers.length ? buyers : sellers).reduce((sum, entry) => sum + entry.amount, 0);
    events.push({
      key: `arms_trade:${turnNumber}`,
      type: 'arms_trade',
      category: 'war',
      importance: scaledImportance(25, (buyers[0] ?? sellers[0]).amount),
      payload: { total, buyers: buyers.slice(0, LEDGER_TOP), sellers: sellers.slice(0, LEDGER_TOP) }
    });
  }
  return events;
}

function detectFinanceChanges(prev, { transfers, ledger }, turnNumber) {
  return [...detectTransfers(transfers), ...detectLedger(prev, ledger, turnNumber)];
}

export { detectFinanceChanges };
