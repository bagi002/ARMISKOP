import { Chip, DataTable } from '../ui';
import { describeCompliance, describePots, describeRequestFactors, describeStatus } from '../../utils/confederationBudgetRequestUi';

const HISTORY_COLUMNS = [
  { key: 'createdTurn', label: 'Potez' },
  { key: 'memberName', label: 'Republika' },
  {
    key: 'pots',
    label: 'Kase',
    render: (request) => (
      <span title={describeRequestFactors(request)}>{describePots(request.pots)}{request.manual ? ' · rucno' : ''}</span>
    )
  },
  {
    key: 'status',
    label: 'Odgovor',
    render: (request) => {
      const status = describeStatus(request);
      return <Chip tone={status.tone}>{status.label}</Chip>;
    }
  },
  {
    key: 'compliance',
    label: 'Ispunjenje',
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

// Posljednji budzetski zahtjevi KF sa odgovorom i ishodom provjere ispunjenja (REQ-SW-878).
function ConfederationBudgetRequestHistory({ history }) {
  return (
    <DataTable
      className="state-econ-table budget-request-history"
      label="Posljednji budzetski zahtjevi"
      columns={HISTORY_COLUMNS}
      rows={history ?? []}
      rowKey="id"
      emptyTitle="Nema zahtjeva"
      emptyMessage="KF jos nije slala budzetske zahtjeve republikama."
    />
  );
}

export default ConfederationBudgetRequestHistory;
