import { useMemo } from 'react';
import { LEDGER_LABELS } from '../../utils/companyUi';
import { formatMoney, formatTurn } from '../../utils/procurementUi';
import { DataTable, GamePanel } from '../ui';
import CompanyBusinessHistory from './CompanyBusinessHistory';

// Finansije: likvidnost, razvojni fond, kredit, tok novca po potezima i knjiga (REQ-SW-159, REQ-SW-170, REQ-SW-633).
function buildCashflowTable(cashflow) {
  const turns = [...new Set(cashflow.map((entry) => entry.turn))].sort((left, right) => left - right).slice(-8);
  const types = [...new Set(cashflow.map((entry) => entry.entryType))];
  const rows = types.map((type) => ({
    type,
    values: turns.map((turn) => cashflow.filter((entry) => entry.turn === turn && entry.entryType === type).reduce((sum, entry) => sum + entry.total, 0))
  }));
  const totals = turns.map((_, index) => rows.reduce((sum, row) => sum + row.values[index], 0));
  return { turns, rows, totals };
}

const moneyCell = (value) => <span className={value < 0 ? 'procurement-negative' : ''}>{value ? formatMoney(value) : '-'}</span>;

function CompanyFinanceSection({ simulationId, detail }) {
  const { company, cashflow, ledger, timeline } = detail;
  const finance = company.finance;
  const table = useMemo(() => buildCashflowTable(cashflow), [cashflow]);
  const cashColumns = useMemo(() => [
    { key: 'item', label: 'Stavka', render: (row) => (row.isTotal ? 'Neto' : LEDGER_LABELS[row.type] ?? row.type) },
    ...table.turns.map((turn, index) => ({
      key: `turn-${turn}`, label: formatTurn(turn, timeline), align: 'right',
      render: (row) => (row.isTotal ? <span className={row.values[index] < 0 ? 'procurement-negative' : ''}>{formatMoney(row.values[index])}</span> : moneyCell(row.values[index]))
    }))
  ], [table, timeline]);
  const cashRows = useMemo(() => [...table.rows, { type: 'net-total', isTotal: true, values: table.totals }], [table]);
  const ledgerColumns = [
    { key: 'turn', label: 'Potez', render: (entry) => formatTurn(entry.turn, timeline) },
    { key: 'entryType', label: 'Stavka', render: (entry) => LEDGER_LABELS[entry.entryType] ?? entry.entryType },
    { key: 'amount', label: 'Iznos', align: 'right', render: (entry) => <span className={entry.amount < 0 ? 'procurement-negative' : ''}>{formatMoney(entry.amount)}</span> },
    { key: 'note', label: 'Opis' }
  ];

  return (
    <>
      <GamePanel eyebrow="Finansije" title="Stanje" chamfered={false}>
        <dl className="procurement-variant-facts">
          <div><dt>Novac</dt><dd>{formatMoney(company.cash)}</dd></div>
          <div><dt>Slobodan novac</dt><dd>{formatMoney(finance.freeCash)}</dd></div>
          <div><dt>Ciljna likvidnost</dt><dd>{formatMoney(finance.targetLiquidity)}</dd></div>
          <div><dt>Razvojni fond</dt><dd>{formatMoney(finance.developmentFund)}</dd></div>
          <div><dt>Rezerva za ugovore</dt><dd>{formatMoney(finance.contractReserve)}</dd></div>
          <div><dt>Fiksni troškovi/pot.</dt><dd>{formatMoney(finance.fixedCostsPerTurn)}</dd></div>
          <div><dt>Kredit (povučeno / limit)</dt><dd>{formatMoney(company.creditDrawn)} / {formatMoney(finance.creditLimit)}</dd></div>
          <div><dt>Zaostali troškovi</dt><dd className={company.dueDebt > 0 ? 'procurement-negative' : ''}>{formatMoney(company.dueDebt)}</dd></div>
        </dl>
        <p className="so-note">Firma nema vlasnika: sav višak novca ide u razvoj novog naoružanja i linija.</p>
      </GamePanel>

      <CompanyBusinessHistory simulationId={simulationId} companyId={company.id} />

      <GamePanel eyebrow="Finansije" title="Tok novca po potezima" chamfered={false}>
        <DataTable columns={cashColumns} rows={cashRows} rowKey="type" label="Tok novca po potezima" emptyTitle="Nema toka novca"
          rowClassName={(row) => (row.isTotal ? 'companies-total-row' : undefined)} />
      </GamePanel>

      <GamePanel eyebrow="Finansije" title={`Knjiga (posljednjih ${ledger.length})`} chamfered={false}>
        <div className="companies-scroll-box">
          <DataTable columns={ledgerColumns} rows={ledger} label="Knjiga firme" emptyTitle="Knjiga je prazna" />
        </div>
      </GamePanel>
    </>
  );
}

export default CompanyFinanceSection;
