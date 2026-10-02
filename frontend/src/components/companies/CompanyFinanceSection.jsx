import { useMemo } from 'react';
import { LEDGER_LABELS } from '../../utils/companyUi';
import { formatMoney, formatTurn } from '../../utils/procurementUi';
import CompanyBusinessHistory from './CompanyBusinessHistory';

// Finansije: likvidnost, razvojni fond, kredit, tok novca po potezima i knjiga (REQ-SW-159, REQ-SW-170).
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

function CompanyFinanceSection({ simulationId, detail }) {
  const { company, cashflow, ledger, timeline } = detail;
  const finance = company.finance;
  const table = useMemo(() => buildCashflowTable(cashflow), [cashflow]);

  return (
    <>
      <section className="panel-card">
        <h3>Stanje</h3>
        <dl className="procurement-variant-facts">
          <div><dt>Novac</dt><dd>{formatMoney(company.cash)}</dd></div>
          <div><dt>Slobodan novac</dt><dd>{formatMoney(finance.freeCash)}</dd></div>
          <div><dt>Ciljna likvidnost</dt><dd>{formatMoney(finance.targetLiquidity)}</dd></div>
          <div><dt>Razvojni fond</dt><dd>{formatMoney(finance.developmentFund)}</dd></div>
          <div><dt>Rezerva za ugovore</dt><dd>{formatMoney(finance.contractReserve)}</dd></div>
          <div><dt>Fiksni troskovi/pot.</dt><dd>{formatMoney(finance.fixedCostsPerTurn)}</dd></div>
          <div><dt>Kredit (povuceno / limit)</dt><dd>{formatMoney(company.creditDrawn)} / {formatMoney(finance.creditLimit)}</dd></div>
          <div><dt>Zaostali troskovi</dt><dd className={company.dueDebt > 0 ? 'procurement-negative' : ''}>{formatMoney(company.dueDebt)}</dd></div>
        </dl>
        <p className="muted-text">Firma nema vlasnika: sav visak novca ide u razvoj novog naoruzanja i linija.</p>
      </section>

      <CompanyBusinessHistory simulationId={simulationId} companyId={company.id} />

      <section className="panel-card">
        <h3>Tok novca po potezima</h3>
        <div className="market-table-wrap">
          <table className="procurement-mini-table">
            <thead><tr><th>Stavka</th>{table.turns.map((turn) => <th key={turn}>{formatTurn(turn, timeline)}</th>)}</tr></thead>
            <tbody>
              {table.rows.map((row) => (
                <tr key={row.type}>
                  <td>{LEDGER_LABELS[row.type] ?? row.type}</td>
                  {row.values.map((value, index) => <td key={table.turns[index]} className={value < 0 ? 'procurement-negative' : ''}>{value ? formatMoney(value) : '-'}</td>)}
                </tr>
              ))}
              <tr className="companies-total-row">
                <td>Neto</td>
                {table.totals.map((value, index) => <td key={table.turns[index]} className={value < 0 ? 'procurement-negative' : ''}>{formatMoney(value)}</td>)}
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel-card">
        <h3>Knjiga (poslednjih {ledger.length})</h3>
        <div className="companies-scroll-box">
          <table className="procurement-mini-table">
            <thead><tr><th>Potez</th><th>Stavka</th><th>Iznos</th><th>Opis</th></tr></thead>
            <tbody>
              {ledger.map((entry) => (
                <tr key={entry.id}>
                  <td>{formatTurn(entry.turn, timeline)}</td>
                  <td>{LEDGER_LABELS[entry.entryType] ?? entry.entryType}</td>
                  <td className={entry.amount < 0 ? 'procurement-negative' : ''}>{formatMoney(entry.amount)}</td>
                  <td>{entry.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

export default CompanyFinanceSection;
