import { formatRoundedCurrency } from './displayNumber.js';

// Pregled rashoda zatvorenog poteza (REQ-SW-656 / REQ-SW-660): grupe + detaljne akcije.

function buildLastTurnSpend(turn) {
  if (!turn?.hasData || Number(turn.turnNumber) < 0) return null;
  const groups = (turn.groups ?? [])
    .map((group) => ({
      key: group.key,
      label: group.label,
      total: Number(group.amount ?? group.total) || 0,
      items: (group.items ?? [])
        .map((item) => ({
          key: item.key,
          label: item.label,
          amount: Number(item.amount) || 0
        }))
        .filter((item) => item.amount > 0)
    }))
    .filter((group) => group.total > 0 || group.items.length > 0);
  const actions = (turn.actions ?? [])
    .map((action) => ({
      key: action.key,
      kind: action.kind,
      category: action.category,
      label: action.label,
      cityName: action.cityName ?? null,
      armyName: action.armyName ?? null,
      amount: Number(action.amount) || 0
    }))
    .filter((action) => action.amount > 0);
  const total = Number(turn.total) || 0;
  if (total <= 0 && !groups.length && !actions.length) return null;
  return {
    turnNumber: Number(turn.turnNumber),
    year: turn.year,
    month: turn.month,
    total,
    totalLabel: formatRoundedCurrency(total),
    income: turn.income == null ? null : Number(turn.income),
    balance: turn.balance == null ? null : Number(turn.balance),
    groups,
    actions
  };
}

function describeParentConfederationSpend(notice) {
  if (!notice) return '';
  const total = formatRoundedCurrency(notice.total ?? 0);
  if (Number(notice.turnNumber) < 0) return `${notice.name}: jos nema zatvorenog poteza`;
  return `${notice.name}: ${total} u potezu ${notice.turnNumber}`;
}

export { buildLastTurnSpend, describeParentConfederationSpend };
