import { describeRowDeadline } from '../../utils/headquartersDecisionUi';
import { FailedSources } from '../headquarters/TaskQueue';
import { ViewState } from '../ui';

// Šta je propalo jer je istekao rok, a igrač nije odgovorio.
export function ReportExpired({ items }) {
  return (
    <section className="tr-plate tr-expired" aria-label="Propalo">
      <h3>Propalo{items.length ? <span className="tr-count">{items.length}</span> : null}</h3>
      {items.length ? (
        <ul className="tr-list">
          {items.map((item) => <li key={item.key}><strong>{item.title}</strong><span>{item.state ? `${item.state} · ` : ''}rok je istekao</span></li>)}
        </ul>
      ) : <p className="tr-empty">Nijedan rok nije istekao.</p>}
    </section>
  );
}

// Šta su trajna pravila odgovorila umjesto igrača (REQ-SW-1444); bez pravila nema ni ploče.
export function ReportRules({ rows }) {
  if (!rows.length) return null;
  return (
    <section className="tr-plate" aria-label="Odgovorila pravila">
      <h3>Odgovorila pravila</h3>
      <ul className="tr-list">{rows.map((row) => <li key={row.key}><strong>{row.title}</strong><span>{row.detail}</span></li>)}</ul>
    </section>
  );
}

function describeTask(row, showState) {
  const names = showState ? row.states.map((state) => state.name).join(', ') : '';
  return [names, describeRowDeadline(row) || row.detail].filter(Boolean).join(' · ');
}

// Zahtjevi sa istog spiska kao „Za ovaj potez“; red otvara baš tu stavku (REQ-SW-1383).
function ReportTasks({ tasks, rows, showState, onOpen }) {
  return (
    <section className="tr-plate tr-tasks" aria-label="Traži odgovor">
      <h3>Traži odgovor{rows.length ? <span className="tr-count">{rows.length}</span> : null}</h3>
      <div className="tr-scroll">
        <ViewState isLoading={tasks.isLoading} error={tasks.error} hasData={tasks.hasData} onRetry={tasks.reload}
          errorTitle="Zahtjevi nisu učitani" loadingMessage="Učitavanje zahtjeva…">
          <FailedSources sources={tasks.failedSources} onRetry={tasks.reload} />
          {rows.length ? (
            <ul className="tr-list">
              {rows.map((row) => (
                <li key={row.key}>
                  <button type="button" className={row.urgent ? 'is-urgent' : undefined} onClick={() => onOpen(row)}>
                    <strong>{row.title}</strong><span>{describeTask(row, showState)}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : tasks.failedSources.length ? null : <p className="tr-empty">Ništa ne čeka tvoj odgovor.</p>}
        </ViewState>
      </div>
    </section>
  );
}

export default ReportTasks;
