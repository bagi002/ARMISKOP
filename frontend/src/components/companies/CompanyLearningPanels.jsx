import { formatParameterValue } from '../../utils/companyAgentUi';
import { EXPERIMENT_STATUS_LABELS, SOURCE_LABELS } from '../../utils/companyUi';
import { formatPercent, formatTurn } from '../../utils/procurementUi';

// Ucenje agenta: eksperimenti politike (jedan za drugim, gore ili dole) i istorija promena parametara (REQ-SW-170).
function CompanyLearningPanels({ experiments, parameterChanges, parameters, timeline }) {
  const labelOf = (key) => parameters.find((parameter) => parameter.key === key)?.label ?? key;

  return (
    <div className="companies-section-grid">
      <section className="panel-card">
        <h3>Eksperimenti politike</h3>
        <p className="muted-text">Korak traje 4 poteza; zadrzava se samo uz merljivo poboljsanje, a vracen korak se posle pauze proba u suprotnom smeru.</p>
        {experiments.length === 0 ? <p className="muted-text">Jos nema eksperimenata.</p> : (
          <table className="procurement-mini-table">
            <thead><tr><th>Parametar</th><th>Promena</th><th>Hipoteza</th><th>Period</th><th>Ishod</th></tr></thead>
            <tbody>
              {experiments.map((experiment) => (
                <tr key={experiment.id}>
                  <td>{labelOf(experiment.paramKey)}</td>
                  <td>{formatParameterValue(experiment.oldValue)} → {formatParameterValue(experiment.newValue)}</td>
                  <td>{experiment.hypothesis}</td>
                  <td>{formatTurn(experiment.startTurn, timeline)} – {formatTurn(experiment.endTurn, timeline)}</td>
                  <td>
                    {EXPERIMENT_STATUS_LABELS[experiment.status] ?? experiment.status}
                    {experiment.result !== null && experiment.result !== undefined ? ` (${experiment.result > 0 ? '+' : ''}${formatPercent(experiment.result)})` : ''}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="panel-card">
        <h3>Istorija promena parametara</h3>
        {parameterChanges.length === 0 ? <p className="muted-text">Parametri jos nisu menjani.</p> : (
          <div className="companies-scroll-box">
            <table className="procurement-mini-table">
              <thead><tr><th>Potez</th><th>Parametar</th><th>Promena</th><th>Ko</th><th>Razlog</th></tr></thead>
              <tbody>
                {parameterChanges.map((change) => (
                  <tr key={change.id}>
                    <td>{formatTurn(change.turn, timeline)}</td>
                    <td>{labelOf(change.key)}</td>
                    <td>{formatParameterValue(change.oldValue)} → {formatParameterValue(change.newValue)}</td>
                    <td>{SOURCE_LABELS[change.source] ?? change.source}</td>
                    <td>{change.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export default CompanyLearningPanels;
