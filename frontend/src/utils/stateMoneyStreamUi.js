import { resolveExpenseBudget } from '../../../shared/economy/stateBudgetPolicy.js';
import { describeConfederationKeep, resolveConfederationKeep } from './confederationKeepUi.js';
import { formatSettlementAmount } from './stateSettlementDeskUi.js';

// Slika toka novca i kartice kasa u Novcu (REQ-SW-1425). Tok uvijek crta obračun iz zapisa: zbir traka lijevo su
// očekivani prilivi, a desno dospjela plaćanja, isto kao u računici u traci modula.
const MIN_ROW = 30;
const GAP = 5;
const TREASURY = Object.freeze({ key: 'treasury', label: 'Riznica', balance: null });

const sum = (items) => items.reduce((total, item) => total + item.amount, 0);

// Plaćanje sa svim kasama iz kojih ide: ulaganja ministara se dijele po resoru, ostalo ima jednu kasu.
function splitPayment(entry, ministerForecast, potKeyOf) {
  if (entry.key !== 'minister_investments') return [{ pot: potKeyOf(resolveExpenseBudget(entry.key)), amount: entry.amount }];
  return (ministerForecast?.items ?? []).filter((item) => Number(item.amount) > 0).map((item) => ({ pot: potKeyOf(item.key), amount: Number(item.amount) }));
}

function buildLinks(entries, rows, ministerForecast) {
  const pots = rows.length ? rows : [TREASURY];
  const potKeyOf = (key) => (pots.some((pot) => pot.key === key) ? key : pots[pots.length - 1].key);
  const shares = pots.map((pot) => (rows.length ? pot.applied ?? pot.value ?? pot.share : 100));
  const shareTotal = shares.reduce((total, share) => total + share, 0) || 1;
  const income = entries.income.filter(({ amount }) => amount > 0);
  const expense = entries.expense.filter(({ amount }) => amount > 0);
  const links = [
    ...income.flatMap((entry) => pots.map((pot, index) => ({ side: 'in', entry: entry.id, pot: pot.key, amount: (entry.amount * shares[index]) / shareTotal, isEstimate: Boolean(entry.isEstimate) }))),
    ...expense.flatMap((entry) => splitPayment(entry, ministerForecast, potKeyOf).map((part) => ({ side: 'out', entry: entry.id, isEstimate: Boolean(entry.isEstimate), ...part })))
  ].filter(({ amount }) => amount > 0);
  return { pots, income, expense, links };
}

const columnHeight = (amounts, scale) => amounts.reduce((total, amount) => total + Math.max(MIN_ROW, amount * scale) + GAP, -GAP);

// Najveća razmjera pri kojoj sve tri kolone staju u visinu; ista je svuda, pa se debljine mogu porediti.
function fitScale(columns, height) {
  let low = 0;
  let high = height / Math.max(1, ...columns.flat());
  for (let step = 0; step < 40; step += 1) {
    const middle = (low + high) / 2;
    if (columns.every((amounts) => columnHeight(amounts, middle) <= height)) low = middle;
    else high = middle;
  }
  return low;
}

function placeColumn(items, scale, height) {
  const free = Math.max(0, height - columnHeight(items.map(({ amount }) => amount), scale));
  const gap = GAP + (items.length > 1 ? Math.min(free / (items.length - 1), 26) : 0);
  let top = Math.max(0, height - columnHeight(items.map(({ amount }) => amount), scale) - (gap - GAP) * (items.length - 1)) / 2;
  return items.map((item) => {
    const size = Math.max(MIN_ROW, item.amount * scale);
    const box = { ...item, top, size };
    top += size + gap;
    return box;
  });
}

// Trake jednog čvora slažu se od vrha njegove kutije, redom kojim stoje čvorovi na drugoj strani.
function stackLinks(boxes, links, end, scale) {
  for (const box of boxes) {
    const own = links.filter((link) => link[end] === (box.id ?? box.key));
    let top = box.top + (box.size - sum(own) * scale) / 2;
    for (const link of own) {
      link[`${end}Top`] = top;
      top += link.amount * scale;
    }
  }
}

function buildMoneyStream({ entries, rows, ministerForecast, height = 370 }) {
  const { pots, income, expense, links } = buildLinks(entries, rows, ministerForecast);
  const byAmount = (left, right) => right.amount - left.amount;
  const potAmounts = pots.map((pot) => {
    const flowOf = (side) => sum(links.filter((link) => link.side === side && link.pot === pot.key));
    return { key: pot.key, label: pot.label, inflow: flowOf('in'), outflow: flowOf('out') };
  }).map((pot) => ({ ...pot, amount: Math.max(pot.inflow, pot.outflow) }));
  const columns = [[...income].sort(byAmount), potAmounts, [...expense].sort(byAmount)];
  const full = Math.max(height, ...columns.map((column) => columnHeight(column.map(() => 0), 1)));
  const scale = fitScale(columns.map((column) => column.map(({ amount }) => amount)), full);
  const [left, middle, right] = columns.map((column) => placeColumn(column, scale, full));
  const order = new Map([...left, ...middle, ...right].map((box, index) => [box.id ?? box.key, index]));
  const inside = links.filter(({ side }) => side === 'in').sort((a, b) => order.get(a.entry) - order.get(b.entry) || order.get(a.pot) - order.get(b.pot));
  const outside = links.filter(({ side }) => side === 'out').sort((a, b) => order.get(a.pot) - order.get(b.pot) || order.get(a.entry) - order.get(b.entry));
  stackLinks(left, inside, 'entry', scale);
  stackLinks(middle, inside, 'pot', scale);
  stackLinks(middle, outside, 'pot', scale);
  stackLinks(right, outside, 'entry', scale);
  const bands = [...inside, ...outside].map((link) => ({
    key: `${link.side}/${link.entry}/${link.pot}`, side: link.side, entry: link.entry, pot: link.pot, amount: link.amount, isEstimate: link.isEstimate,
    from: link.side === 'in' ? link.entryTop : link.potTop, to: link.side === 'in' ? link.potTop : link.entryTop, size: link.amount * scale
  }));
  return { height: full, incomes: left, pots: middle, payments: right, bands, inflow: sum(income), outflow: sum(expense) };
}

// Kasa na kartici: planirana ulaganja ministara troše samo ono što ostane poslije obaveza, pa sama ne prave manjak.
function describePotCard(row, ministerForecast) {
  const planned = Number(ministerForecast?.items?.find(({ key }) => key === row.key)?.amount ?? 0);
  const settle = (income) => {
    if (income === null) return { planned, after: null };
    const left = row.balance + income - row.mandatory;
    const spent = Math.min(planned, Math.max(0, left));
    return { planned: spent, after: left - spent };
  };
  const current = settle(row.currentIncome);
  const preview = row.previewIncome === null ? current : settle(row.previewIncome);
  const income = row.previewIncome ?? row.currentIncome;
  const confederationKeep = resolveConfederationKeep(row, ministerForecast);
  // U konfederaciji jedan zbir ne kaže šta fali, jer dio plaćaju republike (REQ-SW-1550).
  const factoryKeep = row.key === 'industry' && !confederationKeep ? Number(ministerForecast?.factoryKeep) || 0 : 0;
  return {
    ...row, planned: preview.planned, currentAfterPlan: current.after, after: preview.after, change: preview.after === null ? null : preview.after - row.balance,
    isShort: preview.after !== null && preview.after < 0, factoryKeep, confederationKeep,
    cover: describePotCover(row, income, factoryKeep, confederationKeep)
  };
}

// Dospjele obaveze imaju prednost; bez njih kasa Industrija govori o čuvanju fabrika.
function describePotCover(row, income, factoryKeep, confederationKeep) {
  if (row.mandatory > 0 || income === null) return describeCover(row, income);
  if (confederationKeep) return describeConfederationKeep(confederationKeep);
  return factoryKeep > 0 ? describeFactoryKeep(row.balance + income, factoryKeep) : describeCover(row, income);
}

// Fabrike bez ulaganja gube nivo (REQ-SW-1516), pa kasa Industrija ima trošak iako nema dospjelih obaveza.
function describeFactoryKeep(money, factoryKeep) {
  const need = `Fabrike traže oko ${formatSettlementAmount(factoryKeep)} po potezu`;
  return money < factoryKeep ? { text: `${need}, a biće ${formatSettlementAmount(money)}`, tone: 'warn' } : { text: need, tone: 'quiet' };
}

function describeCover({ balance, mandatory }, income) {
  if (income === null) return { text: 'Procjena nije dostupna', tone: 'quiet' };
  if (!(mandatory > 0)) return { text: 'Nema dospjelih obaveza', tone: 'quiet' };
  const net = income - mandatory;
  if (balance + net < 0) return { text: `Nedostaje ${formatSettlementAmount(-(balance + net))} za obaveze`, tone: 'bad' };
  if (net >= 0) return { text: 'Priliv pokriva obaveze', tone: 'good' };
  const turns = Math.floor(balance / -net);
  return { text: `Plaća obaveze još ${turns} ${turns % 10 === 1 && turns % 100 !== 11 ? 'potez' : 'poteza'}`, tone: turns <= 4 ? 'warn' : 'quiet' };
}

export { buildMoneyStream, describePotCard };
