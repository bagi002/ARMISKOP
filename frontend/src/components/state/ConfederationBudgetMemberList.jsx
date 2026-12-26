import { formatEur } from '../../utils/cityEconomyUi';
import { describeShares, shortBlockedLabel } from '../../utils/confederationBudgetRequestUi';
import { Chip, DataTable } from '../ui';
import RecommendationFulfilment from './RecommendationFulfilment';

function buildMemberColumns() {
  return [
    {
      key: 'name',
      label: 'Republika',
      render: (member) => (
        <span className="ks-kf-member-cell">
          <strong>{member.name}</strong>
          <small className="ui-muted">
            doprinos {member.contributionPercent}% · {describeShares(member.shares)}
          </small>
        </span>
      )
    },
    {
      key: 'spent',
      label: 'Uloženo (4 pot.)',
      cellClassName: () => 'is-num',
      render: (member) => formatEur(member.spending?.total ?? 0)
    },
    {
      key: 'fulfilment',
      label: 'Ispunjava',
      render: (member) => <RecommendationFulfilment request={member.latest} />
    },
    {
      key: 'status',
      label: 'Status',
      render: (member) => (
        <Chip tone={!member.blockedReason ? 'green' : member.latest ? 'blue' : 'neutral'}
          title={member.blockedReason || 'Republika može primiti preporuku u ovom potezu.'}>
          {shortBlockedLabel(member)}
        </Chip>
      )
    }
  ];
}

const MEMBER_COLUMNS = buildMemberColumns();

// Lijevi registar republika na ekranu Budzetske preporuke KF (Komandni sto, REQ-SW-1347, Issue #857).
function ConfederationBudgetMemberList({ members, selectedKey, onSelect }) {
  return (
    <div className="ks-kf-rec-list">
      <DataTable
        className="state-econ-table confederation-budget-requests-table"
        label="Republike konfederacije"
        columns={MEMBER_COLUMNS}
        rows={members ?? []}
        rowKey="stateId"
        selectedKey={selectedKey}
        onSelect={onSelect}
        emptyTitle="Nema republika"
        emptyMessage="Konfederacija nema republika kojima šalje preporuke."
      />
    </div>
  );
}

export default ConfederationBudgetMemberList;
