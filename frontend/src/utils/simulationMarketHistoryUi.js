import { resolveCurrentMonthName } from './simulationDate';

const withdrawalReasonLabels = {
  manual: 'Ručno povučeno',
  automatic: 'Automatski povučeno',
  ai_bot_stale: 'Odluka kompanije: zastarjelo',
  ai_bot_balance: 'Odluka kompanije: balans',
  ai_bot_rotation: 'Odluka kompanije: osvježenje',
  ai_bot_upgrade: 'Odluka kompanije: nova verzija',
  ai_bot_rebalance: 'Odluka kompanije: rebalans ponude',
  ai_bot_market_performance: 'Odluka kompanije: slab tržišni učinak'
};

function formatMarketInGameDate(year, month) {
  const normalizedYear = Number(year);
  const normalizedMonth = Number(month);

  if (!Number.isInteger(normalizedYear) || normalizedYear <= 0) {
    return '-';
  }

  if (!Number.isInteger(normalizedMonth) || normalizedMonth < 1 || normalizedMonth > 12) {
    return String(normalizedYear);
  }

  return `${resolveCurrentMonthName(normalizedMonth)} ${normalizedYear}.`;
}

function formatMarketListedDate(listedYear, listedMonth) {
  return formatMarketInGameDate(listedYear, listedMonth);
}

function formatMarketWithdrawnDate(withdrawnYear, withdrawnMonth) {
  return formatMarketInGameDate(withdrawnYear, withdrawnMonth);
}

function resolveMarketWithdrawalReasonLabel(reason) {
  return withdrawalReasonLabels[reason] ?? 'Povučeno';
}

export { formatMarketListedDate, formatMarketWithdrawnDate, resolveMarketWithdrawalReasonLabel };
