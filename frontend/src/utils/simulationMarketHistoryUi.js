import { resolveCurrentMonthName } from './simulationDate';

const withdrawalReasonLabels = {
  manual: 'Rucno povuceno',
  automatic: 'Automatski povuceno',
  ai_bot_stale: 'AI bot: zastarelo',
  ai_bot_balance: 'AI bot: balans',
  ai_bot_rotation: 'AI bot: osvezenje',
  ai_bot_upgrade: 'AI bot: nova verzija',
  ai_bot_rebalance: 'AI bot: rebalans ponude',
  ai_bot_market_performance: 'AI bot: slab trzisni ucinak'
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
  return withdrawalReasonLabels[reason] ?? 'Povuceno';
}

export { formatMarketListedDate, formatMarketWithdrawnDate, resolveMarketWithdrawalReasonLabel };
