import { formatParameterValue } from '../../utils/companyAgentUi';
import { EXPERIMENT_STATUS_LABELS, SOURCE_LABELS } from '../../utils/companyUi';
import { formatPercent, formatTurn } from '../../utils/procurementUi';
import { DataTable, GamePanel } from '../ui';

// Ucenje agenta: eksperimenti politike (jedan za drugim, gore ili dole) i istorija promena parametara (REQ-SW-170, REQ-SW-633).
function CompanyLearningPanels({ experiments, parameterChanges, parameters, timeline }) {
  const labelOf = (key) => parameters.find((parameter) => parameter.key === key)?.label ?? key;
  const change = (entry) => `${formatParameterValue(entry.oldValue)} → ${formatParameterValue(entry.newValue)}`;
  const experimentColumns = [
    { key: 'paramKey', label: 'Parametar', render: (entry) => labelOf(entry.paramKey) },
    { key: 'change', label: 'Promjena', render: change },
    { key: 'hypothesis', label: 'Hipoteza' },
    { key: 'period', label: 'Period', render: (entry) => `${formatTurn(entry.startTurn, timeline)} – ${formatTurn(entry.endTurn, timeline)}` },
    {
      key: 'status', label: 'Ishod',
      render: (entry) => `${EXPERIMENT_STATUS_LABELS[entry.status] ?? entry.status}${entry.result !== null && entry.result !== undefined ? ` (${entry.result > 0 ? '+' : ''}${formatPercent(entry.result)})` : ''}`
    }
  ];
  const changeColumns = [
    { key: 'turn', label: 'Potez', render: (entry) => formatTurn(entry.turn, timeline) },
    { key: 'key', label: 'Parametar', render: (entry) => labelOf(entry.key) },
    { key: 'change', label: 'Promjena', render: change },
    { key: 'source', label: 'Ko', render: (entry) => SOURCE_LABELS[entry.source] ?? entry.source },
    { key: 'reason', label: 'Razlog' }
  ];

  return (
    <div className="companies-section-grid">
      <GamePanel eyebrow="Učenje" title="Eksperimenti politike" chamfered={false}>
        <p className="so-note">Korak traje 4 poteza; zadržava se samo uz merljivo poboljšanje, a vraćen korak se poslije pauze proba u suprotnom smjeru.</p>
        <DataTable columns={experimentColumns} rows={experiments} label="Eksperimenti politike" emptyTitle="Još nema eksperimenata" />
      </GamePanel>

      <GamePanel eyebrow="Učenje" title="Istorija promjena parametara" chamfered={false}>
        <div className="companies-scroll-box">
          <DataTable columns={changeColumns} rows={parameterChanges} label="Istorija promjena parametara" emptyTitle="Parametri još nisu mijenjani" />
        </div>
      </GamePanel>
    </div>
  );
}

export default CompanyLearningPanels;
