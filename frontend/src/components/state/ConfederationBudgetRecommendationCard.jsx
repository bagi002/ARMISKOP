import { useEffect, useState } from 'react';
import { fetchMemberBudgetRecommendation } from '../../api/confederationBudgetRequestApi';
import { describeCompliance, describeKfCutChips, formatShareDelta } from '../../utils/confederationBudgetRequestUi';
import { Chip, DataTable } from '../ui';
import DashCard from './DashCard';

const COLUMNS = [
  { key: 'name', label: 'Kasa', render: (row) => <span className="budget-recommendation-pot">{row.name}</span> },
  { key: 'current', label: 'Sada', render: (row) => `${row.current}%` },
  { key: 'recommended', label: 'Preporuka KF', render: (row) => <strong>{row.recommended}%</strong> },
  {
    key: 'delta',
    label: 'Razlika',
    cellClassName: (row) => (row.delta > 0 ? 'is-up' : row.delta < 0 ? 'is-down' : 'ui-muted'),
    render: (row) => formatShareDelta(row.delta)
  }
];

// Preporuka KF za budzet republike (REQ-SW-880, Issue #351): koliko KF smanjuje svoja ulaganja i koliko budzeta
// KF preporucuje po kasama. Samo obavjestenje, bez prihvatanja ili odbijanja.
function ConfederationBudgetRecommendationCard({ simulationId, stateId }) {
  const [record, setRecord] = useState(null);

  useEffect(() => {
    let active = true;
    fetchMemberBudgetRecommendation(simulationId, stateId)
      .then((next) => active && setRecord(next))
      .catch(() => active && setRecord(null));
    return () => {
      active = false;
    };
  }, [simulationId, stateId]);

  const recommendation = record?.recommendation;
  if (!recommendation || !recommendation.rows?.length) return null;
  const cuts = describeKfCutChips(recommendation.kfCuts);
  const compliance = describeCompliance(recommendation);
  const meta = recommendation.active
    ? `potez ${recommendation.createdTurn} · važi do poteza ${recommendation.validUntilTurn}`
    : `potez ${recommendation.createdTurn} · istekla`;

  return (
    <DashCard title={`Preporuka KF ${recommendation.confederationName ?? ''}`.trim()} meta={meta} className="confederation-budget-recommendation-card">
      <p className="ui-muted">
        Samo preporuka: republika je ne prihvata niti odbija i nema posljedica na odnos.
        {recommendation.contributionPercent !== null ? ` Republika daje KF ${recommendation.contributionPercent}% doprinosa.` : ''}
      </p>
      <div className="budget-recommendation-cuts">
        <span className="budget-recommendation-label">KF smanjuje svoja ulaganja:</span>
        {cuts.length
          ? cuts.map((cut) => <Chip key={cut.key} tone="gold">{cut.label}</Chip>)
          : <span className="ui-muted">ne smanjuje</span>}
        {cuts.length ? <span className="ui-muted">vojsku zadržava</span> : null}
        {recommendation.customShares ? <Chip tone="blue">Zadato ručno</Chip> : null}
      </div>
      {recommendation.note ? (
        <p className="budget-recommendation-note"><strong>Smjernica KF:</strong> {recommendation.note}</p>
      ) : null}
      <DataTable
        className="state-econ-table budget-recommendation-table"
        label="Preporučena raspodjela budžeta republike"
        columns={COLUMNS}
        rows={recommendation.rows}
        rowKey="key"
      />
      {recommendation.educationNote ? <p className="ui-muted">Obrazovanje: {recommendation.educationNote}.</p> : null}
      {compliance.label !== '—' ? (
        <p className="budget-recommendation-check">
          Provjera KF: <Chip tone={compliance.tone} title={compliance.hint}>{compliance.label}</Chip>
          {compliance.hint ? <small className="ui-muted"> {compliance.hint}</small> : null}
        </p>
      ) : null}
    </DashCard>
  );
}

export default ConfederationBudgetRecommendationCard;
