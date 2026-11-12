// Zajednicka pravila knjiga rashoda i prihoda drzave po potezu (REQ-SW-262, REQ-SW-265).
// categories: [{ key, label, group }], groups: [{ key, label }] u redosledu prikaza.

function createLedgerIndex(categories) {
  return new Map(categories.map((category, index) => [category.key, { ...category, order: index }]));
}

function sumLedgerAmounts(amounts) {
  return Object.values(amounts ?? {}).reduce((sum, amount) => sum + amount, 0);
}

// amounts: { kategorija: iznos } za potez; previousAmounts za poredjenje sa prethodnim potezom (ili null).
// Kategorije se sortiraju po iznosu; kategorija bez iznosa u ovom potezu ostaje ako je postojala u prethodnom.
function buildLedgerBreakdown(index, amounts = {}, previousAmounts = null) {
  const total = sumLedgerAmounts(amounts);
  const keys = new Set([...Object.keys(amounts), ...Object.keys(previousAmounts ?? {})]);
  return [...keys]
    .filter((key) => (amounts[key] ?? 0) > 0 || (previousAmounts?.[key] ?? 0) > 0)
    .map((key) => {
      const amount = amounts[key] ?? 0;
      const previousAmount = previousAmounts ? previousAmounts[key] ?? 0 : null;
      return {
        key,
        label: index.get(key)?.label ?? key,
        group: index.get(key)?.group ?? 'other',
        amount,
        percent: total > 0 ? (amount / total) * 100 : 0,
        previousAmount,
        change: previousAmount === null ? null : amount - previousAmount
      };
    })
    .sort((left, right) => right.amount - left.amount
      || (index.get(left.key)?.order ?? 99) - (index.get(right.key)?.order ?? 99));
}

// Grupe za krug: zbir stavki, udeo, promena i stavke grupe; grupa bez iznosa u oba poteza se izostavlja.
function buildLedgerGroups(groups, categories) {
  const total = categories.reduce((sum, category) => sum + category.amount, 0);
  const hasPrevious = categories.some((category) => category.previousAmount !== null);
  return groups
    .map((group) => {
      const items = categories.filter((category) => category.group === group.key);
      const amount = items.reduce((sum, item) => sum + item.amount, 0);
      const previousAmount = hasPrevious ? items.reduce((sum, item) => sum + (item.previousAmount ?? 0), 0) : null;
      return {
        key: group.key,
        label: group.label,
        amount,
        percent: total > 0 ? (amount / total) * 100 : 0,
        previousAmount,
        change: previousAmount === null ? null : amount - previousAmount,
        items
      };
    })
    .filter((group) => group.items.length > 0)
    .sort((left, right) => right.amount - left.amount);
}

// Redovi baze { turnNumber, category, amount } -> Map(potez -> { kategorija: iznos }).
function groupLedgerRows(rows) {
  const byTurn = new Map();
  rows.forEach((row) => {
    const turn = Number(row.turnNumber);
    const amounts = byTurn.get(turn) ?? {};
    amounts[row.category] = (amounts[row.category] ?? 0) + Number(row.amount ?? 0);
    byTurn.set(turn, amounts);
  });
  return byTurn;
}

export { buildLedgerBreakdown, buildLedgerGroups, createLedgerIndex, groupLedgerRows, sumLedgerAmounts };
