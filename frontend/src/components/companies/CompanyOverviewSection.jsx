import { GOAL_KEYS, GOAL_LABELS } from '../../utils/companyUi';
import { formatMoney, formatPercent, formatTurn } from '../../utils/procurementUi';

const BUYER_CLASS_HINTS = { A: 'pouzdan platisa', B: 'uglavnom placa', C: 'rizican', D: 'samo uz visok avans' };

// Pregled: KPI po ciljevima, poslednja odluka uprave i procena platezne sposobnosti kupaca (REQ-SW-165, REQ-SW-170).
function CompanyOverviewSection({ detail }) {
  const { company, decisions, buyers, timeline } = detail;
  const summary = decisions.find((decision) => decision.actionType === 'BOARD_SUMMARY');

  return (
    <div className="companies-section-grid">
      <details className="panel-card companies-disclosure">
        <summary>Ciljevi i ostvarenje <span>Skor {formatPercent(company.goalScore, 0)}</span></summary>
        <div className="market-table-wrap">
        <table className="procurement-mini-table">
          <thead><tr><th>Cilj</th><th>Tezina</th><th>Ostvarenje</th><th>Doprinos skoru</th></tr></thead>
          <tbody>
            {GOAL_KEYS.map((key) => (
              <tr key={key} className={key === company.weakestGoal ? 'companies-row-highlight' : ''}>
                <td>{GOAL_LABELS[key]}{key === company.weakestGoal ? <span className="procurement-badge warning">najslabiji</span> : null}</td>
                <td>{formatPercent(company.goals?.[key] ?? 0, 0)}</td>
                <td>
                  <div className="companies-kpi-bar"><span style={{ width: `${Math.round((company.kpis?.[key] ?? 0) * 100)}%` }} /></div>
                  {formatPercent(company.kpis?.[key] ?? 0, 0)}
                </td>
                <td>{formatPercent(Number(company.goals?.[key] ?? 0) * Number(company.kpis?.[key] ?? 0), 1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
        <p className="muted-text">Tezine menja GM u sekciji „Agent“; najslabiji cilj odredjuje polugu sledeceg eksperimenta.</p>
      </details>

      <section className="panel-card">
        <h3>Poslednja sjednica uprave</h3>
        {summary ? (
          <>
            <p>{summary.reason}</p>
            <p className="muted-text">{formatTurn(summary.turn, timeline)} · odluke po pravilima i parametrima firme</p>
          </>
        ) : <p className="muted-text">Uprava jos nije zasedala (sjednica je posle svakog poteza).</p>}
        <dl className="procurement-variant-facts">
          <div><dt>Prihod (4 pot.)</dt><dd>{formatMoney(company.finance.revenue4)}</dd></div>
          <div><dt>Dobit (4 pot.)</dt><dd>{formatMoney(company.finance.operatingProfit4)}</dd></div>
          <div><dt>Kapacitet</dt><dd>{Math.round(company.capacityPoints)} bod./pot.</dd></div>
          <div><dt>Isporuke na vreme</dt><dd>{formatPercent(company.onTimeRate, 0)}</dd></div>
        </dl>
      </section>

      <section className="panel-card companies-wide">
        <h3>Kupci: procena placanja</h3>
        {buyers.length === 0 ? <p className="muted-text">Jos nema drzava kupaca u ovoj simulaciji.</p> : <div className="market-table-wrap">
        <table className="procurement-mini-table">
          <thead><tr><th>Drzava</th><th>Budzet</th><th>Prihod/pot.</th><th>U ratu</th><th>Verovatnoca placanja</th><th>Klasa</th></tr></thead>
          <tbody>
            {buyers.map((buyer) => (
              <tr key={buyer.stateId}>
                <td>{buyer.name}{buyer.marketBan ? ' (UN zabrana)' : ''}</td>
                <td>{formatMoney(buyer.budget)}</td>
                <td>{formatMoney(buyer.income)}</td>
                <td>{buyer.atWar ? 'Da' : 'Ne'}</td>
                <td>{buyer.paymentProbability === null ? 'nema istorije' : formatPercent(buyer.paymentProbability, 0)}</td>
                <td>{buyer.buyerClass ? `${buyer.buyerClass} · ${BUYER_CLASS_HINTS[buyer.buyerClass] ?? ''}` : '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>}
      </section>
    </div>
  );
}

export default CompanyOverviewSection;
