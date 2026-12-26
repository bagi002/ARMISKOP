import { DataTable } from '../ui';
import { describePots, describeRecommendationChanges } from '../../utils/confederationBudgetRequestUi';
import RecommendationFulfilment from './RecommendationFulfilment';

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
    key: 'fulfilment',
    label: 'Ispunjava preporuku',
    render: (request) => <RecommendationFulfilment request={request} detailed />
  }
];

// Posljednje budzetske preporuke KF sa preporucenom raspodjelom i procentom ispunjenja (REQ-SW-878, REQ-SW-1498).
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
