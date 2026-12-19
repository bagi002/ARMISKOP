import { formatRoundedNumber } from './displayNumber.js';
import { describeTurnCosts, resolveArmyTurnCosts } from './armyTurnCostsUi.js';

// Vojska kao dosije (REQ-SW-588, UI-07): plocice zaglavlja i tabovi pod-kartica.

// Novac vojske: budzet (REQ-SW-388) ili, bez budzeta, troskovi po potezu (REQ-SW-486); zatim sastav i ljudstvo.
function buildArmyHeaderTiles(army, { holdingCount = 0, unitCount = 0 } = {}) {
  const money = army.budget
    ? {
      key: 'money',
      label: 'Budžet vojske',
      value: `${formatRoundedNumber(army.budget.balance)} EUR`,
      hint: `raspoloživo poslije obaveza ${formatRoundedNumber(army.budget.spendable)} EUR`,
      tone: army.budget.balance < 0 ? 'red' : 'gold',
      trend: army.budget.balance < 0 ? 'down' : null
    }
    : (() => {
      const costs = resolveArmyTurnCosts(army);
      return { key: 'money', label: 'Troškovi / potez', value: `${formatRoundedNumber(costs.total)} EUR`, hint: describeTurnCosts(costs), tone: 'neutral', trend: null };
    })();
  return [
    money,
    { key: 'structure', label: 'Sastav', value: `${formatRoundedNumber(unitCount)} jedinica`, hint: `${formatRoundedNumber(holdingCount)} grupa`, tone: 'neutral', trend: null },
    { key: 'personnel', label: 'Vojnici', value: formatRoundedNumber(army.soldiers ?? 0), hint: `${formatRoundedNumber(army.personnel ?? 0)} ljudi ukupno`, tone: 'neutral', trend: null },
    { key: 'points', label: 'Borbena moć', value: `${formatRoundedNumber(army.points ?? 0)} BP`, hint: null, tone: 'neutral', trend: null }
  ];
}

// Pod-kartice vojske -> GameTabs; badge { text, alert } sa stranice vojske postaje broj i "!".
function toArmyTabs(views, badges = {}) {
  return (views ?? []).map((view) => ({
    key: view.key,
    label: view.label,
    badge: badges[view.key]?.text ?? null,
    alert: badges[view.key]?.alert ?? null
  }));
}

export { buildArmyHeaderTiles, toArmyTabs };
