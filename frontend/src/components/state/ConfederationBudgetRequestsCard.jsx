import { useCallback, useEffect, useState } from 'react';
import {
  fetchConfederationBudgetRequests, sendConfederationBudgetRequest, sendConfederationBudgetRequestToAll
} from '../../api/confederationBudgetRequestApi';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { formatEur } from '../../utils/cityEconomyUi';
import {
  BUDGET_REQUEST_RULES_NOTE, EQUAL_BULK_SHARES, buildNoteDrafts, buildPotDrafts, buildShareDrafts,
  describeCompliance, describeShares, describeStatus, togglePot
} from '../../utils/confederationBudgetRequestUi';
import { Chip, DataTable, GameButton, LoadingState, useToast } from '../ui';
import ConfederationBudgetBulkPanel from './ConfederationBudgetBulkPanel';
import ConfederationBudgetMemberPanel from './ConfederationBudgetMemberPanel';
import ConfederationBudgetRequestHistory from './ConfederationBudgetRequestHistory';
import DashCard from './DashCard';

function buildMemberColumns() {
  return [
    {
      key: 'name',
      label: 'Republika',
      render: (member) => (
        <span className="ks-kf-member-cell">
          <strong>{member.name}</strong>
          <small className="ui-muted">doprinos {member.contributionPercent}%</small>
        </span>
      )
    },
    {
      key: 'shares',
      label: 'Važi sada',
      cellClassName: () => 'ui-muted',
      render: (member) => describeShares(member.shares)
    },
    {
      key: 'spent',
      label: 'Potrošnja (4 pot.)',
      cellClassName: () => 'is-num',
      render: (member) => formatEur(member.spending?.total ?? 0)
    },
    {
      key: 'latest',
      label: 'Status',
      render: (member) => {
        const status = describeStatus(member.latest);
        const compliance = describeCompliance(member.latest);
        return (
          <span className="budget-request-compliance">
            <Chip tone={status.tone}>{member.latest ? `Potez ${member.latest.createdTurn}` : status.label}</Chip>
            {member.latest ? <Chip tone={compliance.tone} title={compliance.hint}>{compliance.label}</Chip> : null}
          </span>
        );
      }
    }
  ];
}

// Budzetske preporuke KF republikama (REQ-SW-874, REQ-SW-878, REQ-SW-1344, Issue #851):
// lijevo registar republika sa potrosnjom, desno detalj resora, ocekivanih procenata po 5 kasa i pismena smjernica.
function ConfederationBudgetRequestsCard({ simulationId, stateId, selectedMemberId = null }) {
  const { ownsState } = useMultiplayer();
  const { notify } = useToast();
  const canEdit = ownsState ? ownsState(Number(stateId)) : true;
  const [record, setRecord] = useState(null);
  const [activeId, setActiveId] = useState(selectedMemberId == null ? null : Number(selectedMemberId));
  const [mode, setMode] = useState('single');
  const [potDrafts, setPotDrafts] = useState({});
  const [shareDrafts, setShareDrafts] = useState({});
  const [noteDrafts, setNoteDrafts] = useState({});
  const [bulkPots, setBulkPots] = useState(['infrastructure', 'industry']);
  const [bulkUseShares, setBulkUseShares] = useState(false);
  const [bulkShares, setBulkShares] = useState({ ...EQUAL_BULK_SHARES });
  const [bulkNote, setBulkNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const apply = useCallback((next) => {
    setRecord(next);
    setPotDrafts(buildPotDrafts(next.members));
    setShareDrafts(buildShareDrafts(next.members));
    setNoteDrafts(buildNoteDrafts(next.members));
    setActiveId((current) => {
      if (current && next.members.some((member) => member.stateId === current)) return current;
      if (selectedMemberId != null && next.members.some((member) => member.stateId === Number(selectedMemberId))) {
        return Number(selectedMemberId);
      }
      return next.members[0]?.stateId ?? null;
    });
  }, [selectedMemberId]);

  useEffect(() => {
    if (selectedMemberId != null) setActiveId(Number(selectedMemberId));
  }, [selectedMemberId]);

  useEffect(() => {
    let active = true;
    fetchConfederationBudgetRequests(simulationId, stateId)
      .then((next) => active && apply(next))
      .catch((loadError) => active && setError(loadError.message));
    return () => {
      active = false;
    };
  }, [simulationId, stateId, apply]);

  const selectedMember = record?.members.find((member) => member.stateId === activeId) ?? record?.members[0] ?? null;

  const changePot = (memberId, pot) => setPotDrafts((current) => ({
    ...current,
    [memberId]: togglePot(current[memberId] ?? [], pot)
  }));

  const changeShare = (memberId, potKey, rawValue) => {
    const parsed = rawValue === '' ? 0 : Math.max(0, Math.min(100, Math.round(Number(rawValue) || 0)));
    setShareDrafts((current) => ({
      ...current,
      [memberId]: { ...(current[memberId] ?? {}), [potKey]: parsed }
    }));
  };

  const resetShares = (member) => setShareDrafts((current) => ({
    ...current,
    [member.stateId]: { ...member.shares }
  }));

  const changeNote = (memberId, value) => setNoteDrafts((current) => ({
    ...current,
    [memberId]: value
  }));

  const send = async (member) => {
    setBusy(true);
    setError('');
    try {
      const next = await sendConfederationBudgetRequest(
        simulationId, stateId, member.stateId, potDrafts[member.stateId] ?? [],
        { targetShares: shareDrafts[member.stateId], note: noteDrafts[member.stateId] ?? '' }
      );
      apply(next);
      notify({ tone: 'green', title: `Preporuka za ${member.name}`, message: next.message });
    } catch (sendError) {
      setError(sendError.message);
    } finally {
      setBusy(false);
    }
  };

  const sendAll = async () => {
    setBusy(true);
    setError('');
    try {
      const next = await sendConfederationBudgetRequestToAll(
        simulationId, stateId, bulkPots,
        { targetShares: bulkUseShares ? bulkShares : null, note: bulkNote }
      );
      apply(next);
      notify({ tone: 'green', title: 'Preporuka za sve republike', message: next.message });
    } catch (sendError) {
      setError(sendError.message);
    } finally {
      setBusy(false);
    }
  };

  const changeBulkShare = (potKey, rawValue) => {
    const parsed = rawValue === '' ? 0 : Math.max(0, Math.min(100, Math.round(Number(rawValue) || 0)));
    setBulkShares((current) => ({ ...current, [potKey]: parsed }));
  };

  if (!record && !error) return <LoadingState message="Učitavanje budžetskih preporuka…" />;
  return (
    <DashCard title="Budžetske preporuke republikama" meta="stvarno ulaganje · očekivanje KF · smjernice" className="confederation-budget-requests-card">
      <p className="ui-muted">{BUDGET_REQUEST_RULES_NOTE} Premijer KF šalje preporuke i sam uz svaki primijenjen budžet.</p>
      {record ? (
        <div className="ks-kf-bulk-mode-bar" role="tablist" aria-label="Režim slanja preporuka">
          <GameButton size="small" variant={mode === 'single' ? 'primary' : undefined} onClick={() => setMode('single')}>
            Jednoj republici
          </GameButton>
          <GameButton size="small" variant={mode === 'all' ? 'primary' : undefined} onClick={() => setMode('all')}>
            Svima isto
          </GameButton>
        </div>
      ) : null}
      {record ? (
        <div className="ks-kf-rec-split">
          <div className="ks-kf-rec-list">
            <DataTable
              className="state-econ-table confederation-budget-requests-table"
              label="Budžetske preporuke republikama"
              columns={buildMemberColumns()}
              rows={record.members}
              rowKey="stateId"
              selectedKey={mode === 'single' ? selectedMember?.stateId : undefined}
              onSelect={(member) => {
                setActiveId(member.stateId);
                setMode('single');
              }}
              emptyTitle="Nema republika"
              emptyMessage="Konfederacija nema republika kojima šalje preporuke."
            />
          </div>
          {mode === 'all' ? (
            <ConfederationBudgetBulkPanel
              members={record.members}
              selectedMember={selectedMember}
              canEdit={canEdit}
              busy={busy}
              draftPots={bulkPots}
              useCustomShares={bulkUseShares}
              draftShares={bulkShares}
              draftNote={bulkNote}
              onTogglePot={(pot) => setBulkPots((current) => togglePot(current, pot))}
              onToggleCustomShares={setBulkUseShares}
              onShareChange={changeBulkShare}
              onSetShares={setBulkShares}
              onNoteChange={setBulkNote}
              onSendAll={sendAll}
            />
          ) : (
            <ConfederationBudgetMemberPanel
              member={selectedMember}
              simulationId={simulationId}
              stateId={stateId}
              canEdit={canEdit}
              busy={busy}
              draftPots={selectedMember ? (potDrafts[selectedMember.stateId] ?? []) : []}
              draftShares={selectedMember ? (shareDrafts[selectedMember.stateId] ?? selectedMember.shares) : {}}
              draftNote={selectedMember ? (noteDrafts[selectedMember.stateId] ?? '') : ''}
              onTogglePot={(pot) => selectedMember && changePot(selectedMember.stateId, pot)}
              onShareChange={(potKey, value) => selectedMember && changeShare(selectedMember.stateId, potKey, value)}
              onResetShares={() => selectedMember && resetShares(selectedMember)}
              onNoteChange={(value) => selectedMember && changeNote(selectedMember.stateId, value)}
              onSend={() => selectedMember && send(selectedMember)}
            />
          )}
        </div>
      ) : null}
      {error ? <p className="form-message error" role="alert">{error}</p> : null}
      {record ? <ConfederationBudgetRequestHistory history={record.history} /> : null}
    </DashCard>
  );
}

export default ConfederationBudgetRequestsCard;
