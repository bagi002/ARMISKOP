import { STATE_EXPENSE } from '../../../shared/economy/stateExpensePolicy.js';
import { formatEur, formatPercent } from './cityEconomyUi.js';
import { formatRoundedNumber } from './displayNumber.js';
import { formatTurn } from './procurementUi.js';
import { formatUpkeepRateLabel } from './armyReadinessUi.js';
import { DEBT_KIND_LABELS, DEBT_STATUS_LABELS, sumGroup } from './stateFinanceUi.js';
import { resolveCurrentMonthName } from './simulationDate.js';

// Obaveza kao službeni dokument (REQ-SW-1428): ko je izdaje, broj, predmet, tekst, podaci, zbir i potpis.
const OFFICES = Object.freeze({
  premier: { ministry: 'Predsjedništvo vlade', role: 'predsjednik vlade' },
  defense: { ministry: 'Ministarstvo odbrane', role: 'ministar odbrane' },
  education: { ministry: 'Ministarstvo prosvjete', role: 'ministar prosvjete' },
  foreign: { ministry: 'Ministarstvo spoljnih poslova', role: 'ministar spoljnih poslova' },
  finance: { ministry: 'Ministarstvo finansija', role: 'ministar finansija' }
});
const ITEM_OFFICES = Object.freeze({
  [STATE_EXPENSE.ARMY_UPKEEP]: 'defense', [STATE_EXPENSE.SOLDIER_SALARY]: 'defense', [STATE_EXPENSE.WEAPON_PROCUREMENT]: 'defense',
  [STATE_EXPENSE.UNIVERSITY_UPKEEP]: 'education', [STATE_EXPENSE.SCIENCE_EQUIPMENT]: 'education', [STATE_EXPENSE.UN_TAX]: 'foreign', [STATE_EXPENSE.UN_FINE]: 'foreign',
  [STATE_EXPENSE.PEACE_TRIBUTE]: 'foreign', [STATE_EXPENSE.CONFEDERATION_CONTRIBUTION]: 'foreign', minister_investments: 'premier'
});
const NEXT_SETTLEMENT = 'Za uplatu u sljedećem obračunu';
const BUCKETS = [['active', 'Aktivno'], ['reserve', 'Rezerva'], ['formation', 'Rezervni sastav'], ['transit', 'U prelazu']];
const pieces = (quantity) => `${formatRoundedNumber(quantity)} kom`;

function joinWords(words) {
  return words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} i ${words.at(-1)}`;
}

function describeUpkeep(upkeep) {
  const { summary, weapons, categories, armies } = upkeep ?? {};
  if (!weapons?.length) return { text: ['Država nema naoružanja u vojskama.'] };
  const total = weapons.reduce((sum, weapon) => sum + weapon.quantity, 0);
  const top = weapons.slice(0, 3);
  const share = summary.perTurn > 0 ? Math.round((top.reduce((sum, weapon) => sum + weapon.upkeep, 0) / summary.perTurn) * 100) : 0;
  const names = joinWords(top.map((weapon) => `${weapon.name} (${pieces(weapon.quantity)}, ${formatEur(weapon.upkeep)})`));
  const buckets = BUCKETS.filter(([key]) => summary[key]?.quantity > 0);
  const table = (title, first, rows) => ({ title, head: [first, 'Količina', 'Održavanje po potezu'], rows: rows.map(({ label, quantity, upkeep: cost }) => [label, pieces(quantity), formatEur(cost)]) });
  return {
    text: [
      `Održavanje naoružanja u vojskama staje ${formatEur(summary.perTurn)} po potezu, za ukupno ${pieces(total)}.`,
      `${top.length > 1 ? 'Najskuplje je održavati' : 'Održava se'}: ${names}.${weapons.length > 3 ? ` To je ${share}% cijelog iznosa.` : ''}`,
      `Obračunava se ${formatUpkeepRateLabel()}.`
    ],
    tables: [
      table('Po kategorijama', 'Kategorija', categories.map((entry) => ({ ...entry, label: entry.categoryLabel }))),
      ...(buckets.length > 1 ? [table('Po spremnosti', 'Spremnost', buckets.map(([key, label]) => ({ ...summary[key], label })))] : []),
      ...(armies?.length > 1 ? [table('Po vojsci', 'Vojska', armies.map((army) => ({ ...army, label: army.name })))] : [])
    ]
  };
}

function describeUn(un, lastTurn) {
  const lastPaid = lastTurn?.hasData ? sumGroup(lastTurn, 'un') : null;
  return {
    text: [un.isMember
      ? `Kao članica UN, država plaća taksu od ${formatPercent(un.taxPercent, 1)} bruto prihoda po potezu.${un.estimatedFine > 0 ? ` Zbog kršenja rezolucija prijeti joj i kazna (kršenja: ${un.violationCount}).` : ''}`
      : 'Država nije članica UN.'],
    facts: [
      un.isMember && ['Taksa sljedećeg obračuna (procjena)', formatEur(un.estimatedTax)],
      un.isMember && un.estimatedFine > 0 && ['Kazna sljedećeg obračuna (procjena)', formatEur(un.estimatedFine)],
      lastPaid !== null && ['UN i MMF u posljednjem potezu', formatEur(lastPaid)]
    ],
    tables: [{ title: 'Ukupno plaćeno od početka', head: ['Osnov', 'Iznos'], rows: [
      ['UN taksa', formatEur(un.paid.tax)], ['UN kazne', formatEur(un.paid.fine)],
      ['Dobrovoljne uplate', formatEur(un.paid.manual)], ['Otplata MMF kredita', formatEur(un.paid.imfRepaid)]
    ] }]
  };
}

function describeDebt({ debt, incoming, isClosed, label, amount }) {
  const kind = DEBT_KIND_LABELS[debt.kind] ?? debt.kind;
  const rest = debt.remainingInstallments > 0 ? ` (još ${debt.remainingInstallments})` : '';
  return {
    code: { imf: 'MMF', reparation: 'RP' }[debt.kind] ?? 'KR', id: debt.id, subject: `${kind}: ${label}`,
    text: [isClosed ? 'Obaveza je završena.' : `${incoming ? 'Dug se otplaćuje našoj državi' : 'Naša država otplaćuje dug'} u ratama, po jednu u svakom potezu.`],
    facts: [
      ['Preostali dug', formatEur(debt.remainingAmount)],
      ['Status', DEBT_STATUS_LABELS[debt.status] ?? debt.status],
      ['Rata po potezu', formatEur(debt.installmentAmount)],
      ['Otplaćeno rata', `${debt.paidInstallments}/${debt.installmentCount}${rest}`],
      ['Glavnica', formatEur(debt.principalAmount)],
      ['Kamata', debt.kind === 'reparation' ? '—' : formatPercent(debt.interestPercent, 1)],
      debt.resolutionNumber && ['Rezolucija UN', debt.resolutionNumber]
    ],
    total: isClosed ? null : { label: incoming ? 'Nama stiže u sljedećem obračunu' : NEXT_SETTLEMENT, value: formatEur(amount) }
  };
}

function describeContract({ contract, installment, group }, timeline) {
  return {
    code: 'UG', id: `${contract.id}-${installment.seq}`, subject: `Rata ugovora: ${contract.productName}`,
    text: [`Kompaniji ${contract.companyName} plaća se rata za ugovorenu nabavku: ${contract.productName}, ${contract.quantity} kom.`],
    facts: [
      ['Dospijeva', formatTurn(installment.dueTurn, timeline)],
      ['Vrijednost ugovora', formatEur(contract.totalValue)],
      ['Plaćeno do sada', formatEur(contract.paidTotal)],
      ['Vojska', contract.armyName ?? '—']
    ],
    total: { label: group === 'later' ? 'Iznos ove rate' : NEXT_SETTLEMENT, value: formatEur(installment.amount) }
  };
}

function describeItem(duty, kind, record) {
  const isPlan = duty?.id === 'minister_investments';
  const isUpkeep = !duty || duty.id === STATE_EXPENSE.ARMY_UPKEEP;
  const body = kind === 'un' ? describeUn(record.un, record.expenses?.last) : isUpkeep ? describeUpkeep(record.armyUpkeep)
    : isPlan
      ? { text: ['Ministri planiraju ova ulaganja po svojim mandatima. Iznos je procjena do obračuna.'],
        tables: [{ title: 'Po ministarstvima', head: ['Ministarstvo', 'Planirano'], rows: (record.ministerForecast?.items ?? []).filter(({ amount }) => Number(amount) > 0).map(({ label, amount }) => [label, formatEur(amount)]) }] }
      : { text: [duty.item?.detail ? `Osnov plaćanja: ${duty.item.detail}.` : 'Redovno plaćanje iz državne kase.'] };
  return {
    code: isPlan ? 'VL' : 'OB', id: isPlan ? record.simulation.turnNumber : Object.values(STATE_EXPENSE).indexOf(duty?.id ?? (kind === 'un' ? STATE_EXPENSE.UN_TAX : STATE_EXPENSE.ARMY_UPKEEP)) + 1,
    subject: isUpkeep && kind !== 'un' ? 'Održavanje naoružanja' : duty?.label ?? 'Plaćanja UN', ...body,
    total: duty ? { label: NEXT_SETTLEMENT, value: `${duty.isEstimate ? '≈ ' : ''}${formatEur(duty.amount)}` } : null
  };
}

function resolveOffice(duty, kind) {
  if (duty?.source === 'debt') return 'finance';
  if (duty?.source === 'contract') return 'defense';
  return ITEM_OFFICES[duty?.id] ?? (duty ? 'finance' : kind === 'un' ? 'foreign' : 'defense');
}

// `duty` je null kad izabrana vrsta nema dospjele stavke: održavanje i UN i tada imaju svoj izvještaj.
function buildDutyDocument({ duty, filter, record, timeline }) {
  const kind = duty?.kind ?? filter;
  const office = resolveOffice(duty, kind);
  const { code, id, facts = [], tables = [], ...body } = duty?.source === 'debt' ? describeDebt(duty)
    : duty?.source === 'contract' ? describeContract(duty, timeline) : describeItem(duty, kind, record);
  const holder = record.ministers?.[office] ?? null;
  return {
    ...body, tables, facts: facts.filter(Boolean), state: record.state?.name, ministry: OFFICES[office].ministry,
    number: `${code} ${id}/${timeline.year}`, date: `${resolveCurrentMonthName(timeline.month)} ${timeline.year}, potez ${timeline.turn}`,
    signature: { name: holder ?? 'Vršilac dužnosti', role: OFFICES[office].role, isActing: !holder }
  };
}

export { buildDutyDocument };
