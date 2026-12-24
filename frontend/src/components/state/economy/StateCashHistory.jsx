import { useId, useState } from 'react';
import { buildCashHistory } from '../../../utils/cashHistoryUi';

function CashChart({ history }) {
  const [active, setActive] = useState(null);
  const { points } = history;
  const point = points[active] ?? null;
  const move = (event) => {
    const box = event.currentTarget.getBoundingClientRect();
    const share = box.width ? (event.clientX - box.left) / box.width : 0;
    setActive(Math.max(0, Math.min(points.length - 1, Math.round(share * (points.length - 1)))));
  };
  return (
    <div className="ks-cash-chart" aria-hidden="true">
      <div className="ks-cash-plot" onMouseMove={move} onMouseLeave={() => setActive(null)}>
        <span className="ks-cash-tick" style={{ top: `${history.highY}%` }}>{history.high}</span>
        <span className="ks-cash-tick" style={{ top: `${history.lowY}%` }}>{history.low}</span>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">
          {history.zero !== null ? (
            <>
              <rect className="is-negative" x="0" y={history.zero} width="100" height={100 - history.zero} />
              <line className="is-zero" x1="0" x2="100" y1={history.zero} y2={history.zero} />
            </>
          ) : null}
          <polyline points={history.line} />
          <polyline className="is-estimate" points={history.estimateLine} />
        </svg>
        {history.zero !== null ? <span className={`ks-cash-zero${points[0].isNegative ? ' is-right' : ''}`} style={{ top: `${history.zero}%` }}>U minusu</span> : null}
        {points.map((entry, index) => (index === active || entry.isEstimate || entry.isNegative || index === points.length - 2) ? (
          <i key={entry.turn} className={`${entry.isEstimate ? 'is-estimate' : ''}${entry.isNegative ? ' is-negative' : ''}`} style={{ left: `${entry.x}%`, top: `${entry.y}%` }} />
        ) : null)}
        {point ? <span className="ks-cash-tip" style={{ [point.x > 50 ? 'right' : 'left']: `${point.x > 50 ? 100 - point.x : point.x}%` }}>{point.label}<strong>{point.text}</strong></span> : null}
      </div>
      <p className="ks-cash-axis"><span>Potez {points[0].turn}</span><span>Procjena {points.at(-1).turn}</span></p>
    </div>
  );
}

// Kasa kroz 12 poteza (REQ-SW-1449): puna linija su stvarne vrijednosti, isprekidana je procjena. Čitač ekrana dobija opis i tabelu.
function StateCashHistory({ statistics, stateId, turnNumber, settlement }) {
  const headingId = useId();
  const history = buildCashHistory({ statistics, stateId, turnNumber, settlement });
  if (!history.points.length) return null;
  const caption = 'Kasa po potezima';
  const rows = history.points.map((point) => (
    <tr key={point.turn}><th scope="row">{point.label}</th><td className={point.isNegative ? 'ks-tone-bad' : undefined}>{point.text}{point.isNegative ? ' (minus)' : ''}</td></tr>
  ));
  return (
    <section className="ks-cash" aria-labelledby={headingId}>
      <h4 id={headingId}>Kasa kroz vrijeme</h4>
      {history.hasChart ? (
        <>
          <CashChart history={history} />
          <div className="visually-hidden"><p>{history.summary}</p><table><caption>{caption}</caption><tbody>{rows}</tbody></table></div>
        </>
      ) : <table className="ui-table ks-cash-values"><caption className="visually-hidden">{caption}</caption><tbody>{rows}</tbody></table>}
    </section>
  );
}

export default StateCashHistory;
