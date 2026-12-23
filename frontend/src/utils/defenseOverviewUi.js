import { resolveExpenseBudget } from '../../../shared/economy/stateBudgetPolicy.js';
import { describeCategoryCount } from '../../../shared/military/armyShortagePolicy.js';
import { armyMarketLink } from './marketArmyContext.js';
import { buildMinistryTimeline } from './governmentCabinetUi.js';
import { expectedInflow } from './stateBudgetPotsUi.js';

// Pregled Odbrane na jednom ekranu (REQ-SW-1411, #888): troškovi kase, manjak po kategoriji i posljednje odluke.
const RECENT_DECISIONS = 5;
const COST_LABELS = {
  army_upkeep: 'Održavanje naoružanja',
  weapon_procurement: 'Rate ugovora',
  soldier_salary: 'Plate vojnika'
};
const COST_DETAILS = {
  army_upkeep: 'Aktivno naoružanje, Rezerva i rezervni sastav',
  weapon_procurement: 'Rate koje dospijevaju u sljedećem obračunu',
  soldier_salary: 'Aktivni i rezervni sastav'
};

// Stanje, priliv i troškovi kase Vojska u sljedećem obračunu. null = finansije još nisu poznate.
function buildDefenseTreasury(record) {
  const pot = record?.budgets?.categories?.find(({ key }) => key === 'military');
  if (!pot) return null;
  const income = Number.isFinite(record.budgets.expectedIncome) ? expectedInflow(record.budgets.expectedIncome, pot.share) : null;
  const items = (record.obligations?.items ?? []).filter((item) => resolveExpenseBudget(item.key) === 'military');
  const total = items.reduce((sum, item) => sum + item.amount, 0);
  return {
    balance: pot.balance,
    income,
    mandatory: pot.mandatory,
    after: income === null ? null : pot.balance + income - pot.mandatory,
    costs: items.map((item) => ({
      key: item.key, label: COST_LABELS[item.key] ?? item.label, detail: COST_DETAILS[item.key] ?? item.detail ?? '',
      amount: item.amount, share: total > 0 ? (item.amount / total) * 100 : 0
    }))
  };
}

const describeCover = (row) => [
  row.fromReserve > 0 ? `iz Rezerve ${row.fromReserve.toLocaleString('sr-RS')}` : '',
  row.arriving > 0 ? `stiže ${row.arriving.toLocaleString('sr-RS')}` : ''
].filter(Boolean).join(' · ');

// Zbir manjka svih vojski po kategoriji; svaka vojska se računa posebno jer Rezerva jedne ne popunjava drugu.
function buildDefenseShortage(record) {
  const byCategory = new Map();
  for (const army of record?.armies ?? []) {
    for (const row of army.rows) {
      const entry = byCategory.get(row.value) ?? { key: row.value, label: row.label, missing: 0, fromReserve: 0, arriving: 0, toBuy: 0, armies: [] };
      for (const field of ['missing', 'fromReserve', 'arriving', 'toBuy']) entry[field] += row[field];
      entry.armies.push({ ...row, armyId: army.armyId, stateId: army.stateId, name: army.name, cover: describeCover(row) });
      byCategory.set(row.value, entry);
    }
  }
  return [...byCategory.values()]
    .map((entry) => ({ ...entry, cover: describeCover(entry), armies: entry.armies.sort((a, b) => b.toBuy - a.toBuy) }))
    .sort((a, b) => b.toBuy - a.toBuy || b.missing - a.missing);
}

// Najveći manjak jedne vojske: narudžba se pravi za jednu vojsku, pa i broj na dugmetu važi za nju.
function resolveMainOrder(rows) {
  const best = rows.flatMap((row) => row.armies.map((army) => ({ ...army, category: row.key })))
    .reduce((top, army) => (army.toBuy > (top?.toBuy ?? 0) ? army : top), null);
  return best ? { ...best, text: describeCategoryCount(best.category, best.toBuy, best.label) } : null;
}

function defenseOrderLink(simulationId, army, category, returnTo) {
  return armyMarketLink(simulationId, { id: army.armyId, stateId: army.stateId }, returnTo, category);
}

function buildRecentDecisions(mandate, government, post) {
  return buildMinistryTimeline({ changes: mandate?.changes, decisions: government?.recentDecisions, post }).slice(0, RECENT_DECISIONS);
}

export { buildDefenseShortage, buildDefenseTreasury, buildRecentDecisions, defenseOrderLink, resolveMainOrder };
