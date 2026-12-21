import { Chip, DataTable } from '../ui';
import { describeCompliance, describePots, describeRecommendationChanges } from '../../utils/confederationBudgetRequestUi';

const HISTORY_COLUMNS = [
  { key: 'createdTurn', label: 'Potez' },
  { key: 'memberName', label: 'Republika' },
  {
    key: 'pots',
    label: 'Kase',
    render: (request) => (
      <span>
        {describePots(request.pots)}
        {request.customShares ? ' · zadato' : request.manual ? ' · ručno' : ''}
      </span>
    )
  },
  {
    key: 'changes',
    label: 'Preporučena raspodjela',
    cellClassName: () => 'ui-muted',
    render: (request) => (
      <span className="ks-kf-history-detail">
        <span>{request.rows?.length ? describeRecommendationChanges(request.rows) : 'stari zahtjev'}</span>
        {request.note ? <small>{request.note}</small> : null}
      </span>
    )
  },
  {
    key: 'compliance',
    label: 'Slijedi preporuku',
    render: (request) => {
      const compliance = describeCompliance(request);
      return (
        <span className="budget-request-compliance">
          <Chip tone={compliance.tone}>{compliance.label}</Chip>
          {compliance.hint ? <small className="ui-muted">{compliance.hint}</small> : null}
        </span>
      );
    }
  }
];

// Posljednje budzetske preporuke KF sa preporucenom raspodjelom i ishodom provjere (REQ-SW-878, Issue #351).
function ConfederationBudgetRequestHistory({ history }) {
  return (
    <DataTable
      className="state-econ-table budget-request-history"
      label="Posljednje budžetske preporuke"
      columns={HISTORY_COLUMNS}
      rows={history ?? []}
      rowKey="id"
      emptyTitle="Nema preporuka"
      emptyMessage="KF još nije slala budžetske preporuke republikama."
    />
  );
}

export default ConfederationBudgetRequestHistory;
