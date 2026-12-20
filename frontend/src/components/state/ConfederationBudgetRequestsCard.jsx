import { useCallback, useEffect, useState } from 'react';
import { fetchConfederationBudgetRequests, sendConfederationBudgetRequest } from '../../api/confederationBudgetRequestApi';
import { useMultiplayer } from '../../context/MultiplayerContext';
import {
  BUDGET_REQUEST_RULES_NOTE, POT_OPTIONS, buildPotDrafts, describeCompliance, describeRecommendationChanges, describeShares, describeStatus, togglePot
} from '../../utils/confederationBudgetRequestUi';
import { Chip, DataTable, GameButton, LoadingState, useToast } from '../ui';
import ConfederationBudgetRequestHistory from './ConfederationBudgetRequestHistory';
import DashCard from './DashCard';

function buildColumns({ canEdit, busy, drafts, change, send }) {
  return [
    { key: 'name', label: 'Republika', render: (member) => <span>{member.name}<small className="ui-muted"> · doprinos {member.contributionPercent}%</small></span> },
    { key: 'shares', label: 'Raspodjela republike', cellClassName: () => 'ui-muted', render: (member) => describeShares(member.shares) },
    {
      key: 'latest',
      label: 'Posljednja preporuka',
      render: (member) => {
        const status = describeStatus(member.latest);
        const compliance = describeCompliance(member.latest);
        return (
          <span className="budget-request-compliance">
            <Chip tone={status.tone}>{member.latest ? `Potez ${member.latest.createdTurn}` : status.label}</Chip>
            {member.latest ? <Chip tone={compliance.tone} title={compliance.hint}>{compliance.label}</Chip> : null}
            {member.latest?.rows?.length ? <small className="ui-muted">{describeRecommendationChanges(member.latest.rows)}</small> : null}
          </span>
        );
      }
    },
    {
      key: 'pots',
      label: 'Preporučene kase',
      render: (member) => (
        <span className="budget-request-pots">
          {POT_OPTIONS.map((option) => (
            <label key={option.key} title={option.key === 'education' ? member.education?.note : undefined}>
              <input type="checkbox" checked={(drafts[member.stateId] ?? []).includes(option.key)}
                disabled={!canEdit || busy || Boolean(member.blockedReason)} aria-label={`${member.name}: ${option.label}`}
                onChange={() => change(member.stateId, option.key)} />
              {option.label}{member.recommendedPots?.includes(option.key) ? ' *' : ''}
            </label>
          ))}
          {member.education?.note ? <small className="ui-muted">Preporuka: {member.education.note}.</small> : null}
        </span>
      )
    },
    {
      key: 'send',
      label: '',
      render: (member) => (member.blockedReason
        ? <small className="ui-muted">{member.blockedReason}</small>
        : canEdit ? (
          <GameButton size="small" variant="primary" disabled={busy || !(drafts[member.stateId] ?? []).length}
            onClick={() => send(member)}>Pošalji preporuku</GameButton>
        ) : null)
    }
  ];
}

// Budzetske preporuke KF republikama (REQ-SW-874, REQ-SW-878, Issue #345/#351): igrac koji vodi KF bira kase kojima
// republika treba da da vise budzeta (* = preporuka, ukljucujuci obrazovanje) i prati da li republika slijedi preporuku.
function ConfederationBudgetRequestsCard({ simulationId, stateId, selectedMemberId = null }) {
  const { ownsState } = useMultiplayer();
  const { notify } = useToast();
  const canEdit = ownsState ? ownsState(Number(stateId)) : true;
  const [record, setRecord] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const apply = useCallback((next) => {
    setRecord(next);
    setDrafts(buildPotDrafts(next.members));
  }, []);

  useEffect(() => {
    let active = true;
    fetchConfederationBudgetRequests(simulationId, stateId)
      .then((next) => active && apply(next))
      .catch((loadError) => active && setError(loadError.message));
    return () => {
      active = false;
    };
  }, [simulationId, stateId, apply]);

  const change = (memberId, pot) => setDrafts((current) => ({ ...current, [memberId]: togglePot(current[memberId] ?? [], pot) }));

  const send = async (member) => {
    setBusy(true);
    setError('');
    try {
      const next = await sendConfederationBudgetRequest(simulationId, stateId, member.stateId, drafts[member.stateId] ?? []);
      apply(next);
      notify({ tone: 'green', title: `Preporuka za ${member.name}`, message: next.message });
    } catch (sendError) {
      setError(sendError.message);
    } finally {
      setBusy(false);
    }
  };

  if (!record && !error) return <LoadingState message="Učitavanje budžetskih preporuka…" />;
  return (
    <DashCard title="Budžetske preporuke republikama" meta="smanjenja KF · preporučena raspodjela" className="confederation-budget-requests-card">
      <p className="ui-muted">{BUDGET_REQUEST_RULES_NOTE} Premijer KF šalje preporuke i sam uz svaki primijenjen budžet.</p>
      {record ? (
        <DataTable
          className="state-econ-table confederation-budget-requests-table"
          label="Budžetske preporuke republikama"
          columns={buildColumns({ canEdit, busy, drafts, change, send })}
          rows={record.members}
          rowKey="stateId"
          selectedKey={selectedMemberId == null ? undefined : Number(selectedMemberId)}
          emptyTitle="Nema republika"
          emptyMessage="Konfederacija nema republika kojima šalje preporuke."
        />
      ) : null}
      {record ? <ConfederationBudgetRequestHistory history={record.history} /> : null}
      {error ? <p className="form-message error" role="alert">{error}</p> : null}
    </DashCard>
  );
}

export default ConfederationBudgetRequestsCard;
