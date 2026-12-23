import { useCallback, useEffect, useState } from 'react';
import { sendConfederationBudgetRequest, sendConfederationBudgetRequestToAll } from '../../api/confederationBudgetRequestApi';
import { loadScreenRecord, readScreenRecord } from '../../utils/screenMemory';
import { screenRecords } from '../../utils/screenRecords';
import { useMultiplayer } from '../../context/MultiplayerContext';
import {
  BUDGET_REQUEST_RULES_NOTE, EQUAL_BULK_SHARES, buildNoteDrafts, buildPotDrafts, buildShareDrafts,
  summarizeBulkRecipients, togglePot
} from '../../utils/confederationBudgetRequestUi';
import { Chip, LoadingState, Tooltip, useToast } from '../ui';
import ConfederationBudgetBulkPanel from './ConfederationBudgetBulkPanel';
import ConfederationBudgetMemberList from './ConfederationBudgetMemberList';
import ConfederationBudgetMemberPanel from './ConfederationBudgetMemberPanel';
import ConfederationBudgetRequestHistory from './ConfederationBudgetRequestHistory';
import DashCard from './DashCard';

const RULES_TOOLTIP = `${BUDGET_REQUEST_RULES_NOTE} Premijer KF šalje preporuke i sam uz svaki primijenjen budžet.`;

// Budzetske preporuke KF republikama (REQ-SW-874, REQ-SW-878, REQ-SW-1344, REQ-SW-1346, REQ-SW-1347):
// u desk rezimu bez ugnijezdenih ploca i bez skrola stranice, sa karticama Jednoj republici / Svima isto / Istorija.
function ConfederationBudgetRequestsCard({ simulationId, stateId, selectedMemberId = null, desk = false }) {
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
    const source = screenRecords.budgetRequests(simulationId, stateId);
    const known = readScreenRecord(source);
    if (known) apply(known);
    loadScreenRecord(source, { recent: true })
      .then((next) => active && next !== known && apply(next))
      .catch((loadError) => active && setError(loadError.message));
    return () => {
      active = false;
    };
  }, [simulationId, stateId, apply]);

  const selectedMember = record?.members.find((member) => member.stateId === activeId) ?? record?.members[0] ?? null;
  const counts = summarizeBulkRecipients(record?.members);
  const historyCount = record?.history?.length ?? 0;

  const changePot = (memberId, pot) => setPotDrafts((current) => ({ ...current, [memberId]: togglePot(current[memberId] ?? [], pot) }));
  const changeShare = (memberId, potKey, rawValue) => {
    const parsed = rawValue === '' ? 0 : Math.max(0, Math.min(100, Math.round(Number(rawValue) || 0)));
    setShareDrafts((current) => ({ ...current, [memberId]: { ...(current[memberId] ?? {}), [potKey]: parsed } }));
  };
  const changeBulkShare = (potKey, rawValue) => {
    const parsed = rawValue === '' ? 0 : Math.max(0, Math.min(100, Math.round(Number(rawValue) || 0)));
    setBulkShares((current) => ({ ...current, [potKey]: parsed }));
  };

  const copySelectedToAll = () => {
    if (!selectedMember) return;
    setBulkPots([...(potDrafts[selectedMember.stateId] ?? ['infrastructure', 'industry'])]);
    setBulkShares({ ...(shareDrafts[selectedMember.stateId] ?? selectedMember.shares) });
    setBulkUseShares(true);
    setBulkNote(noteDrafts[selectedMember.stateId] ?? '');
    setMode('all');
  };

  const runAction = async (action, title) => {
    setBusy(true);
    setError('');
    try {
      const next = await action();
      apply(next);
      notify({ tone: 'green', title, message: next.message });
    } catch (sendError) {
      setError(sendError.message);
    } finally {
      setBusy(false);
    }
  };

  const send = (member) => runAction(
    () => sendConfederationBudgetRequest(simulationId, stateId, member.stateId, potDrafts[member.stateId] ?? [], {
      targetShares: shareDrafts[member.stateId], note: noteDrafts[member.stateId] ?? ''
    }),
    `Preporuka za ${member.name}`
  );
  const sendAll = () => runAction(
    () => sendConfederationBudgetRequestToAll(simulationId, stateId, bulkPots, {
      targetShares: bulkUseShares ? bulkShares : null, note: bulkNote
    }),
    'Preporuka za sve republike'
  );

  if (!record && !error) return <LoadingState message="Učitavanje budžetskih preporuka…" />;

  const modeTabs = [
    { key: 'single', label: 'Jednoj republici' },
    { key: 'all', label: `Svima isto (${counts.eligible.length})` },
    ...(desk ? [{ key: 'history', label: `Istorija (${historyCount})` }] : [])
  ];

  const body = (
    <div className={desk ? 'ks-kf-rec-desk' : 'ks-kf-rec-legacy'}>
      <div className="ks-kf-rec-toolbar">
        <div className="ks-kf-rec-mode-tabs" role="tablist" aria-label="Prikaz budžetskih preporuka">
          {modeTabs.map((tab) => (
            <button key={tab.key} type="button" role="tab" aria-selected={mode === tab.key}
              className={`ks-kf-rec-tab${mode === tab.key ? ' is-active' : ''}`}
              onClick={() => setMode(tab.key)}>
              {tab.label}
            </button>
          ))}
        </div>
        <div className="ks-kf-rec-meta">
          <Chip tone={counts.eligible.length ? 'green' : 'neutral'}>Spremne: {counts.eligible.length}</Chip>
          {counts.skipped.length ? <Chip tone="neutral">Preskočene: {counts.skipped.length}</Chip> : null}
          <Tooltip content={RULES_TOOLTIP}>
            <button type="button" className="ks-kf-info-trigger" aria-label="Pravila budžetskih preporuka">
              Informativno · pravila
            </button>
          </Tooltip>
        </div>
      </div>

      {error ? <p className="form-message error ks-kf-rec-error" role="alert">{error}</p> : null}

      {record && mode === 'history' && desk ? (
        <div className="ks-kf-rec-history-pane">
          <ConfederationBudgetRequestHistory history={record.history} />
        </div>
      ) : record ? (
        <div className="ks-kf-rec-split">
          <ConfederationBudgetMemberList
            members={record.members}
            selectedKey={mode === 'single' ? selectedMember?.stateId : undefined}
            onSelect={(member) => { setActiveId(member.stateId); setMode('single'); }}
          />
          {mode === 'all' ? (
            <ConfederationBudgetBulkPanel
              members={record.members} selectedMember={selectedMember} canEdit={canEdit} busy={busy}
              draftPots={bulkPots} useCustomShares={bulkUseShares} draftShares={bulkShares} draftNote={bulkNote}
              onTogglePot={(pot) => setBulkPots((current) => togglePot(current, pot))}
              onToggleCustomShares={setBulkUseShares} onShareChange={changeBulkShare}
              onSetShares={setBulkShares} onNoteChange={setBulkNote} onSendAll={sendAll}
            />
          ) : (
            <ConfederationBudgetMemberPanel
              member={selectedMember} simulationId={simulationId} stateId={stateId} canEdit={canEdit} busy={busy}
              draftPots={selectedMember ? (potDrafts[selectedMember.stateId] ?? []) : []}
              draftShares={selectedMember ? (shareDrafts[selectedMember.stateId] ?? selectedMember.shares) : {}}
              draftNote={selectedMember ? (noteDrafts[selectedMember.stateId] ?? '') : ''}
              onTogglePot={(pot) => selectedMember && changePot(selectedMember.stateId, pot)}
              onShareChange={(potKey, value) => selectedMember && changeShare(selectedMember.stateId, potKey, value)}
              onResetShares={() => selectedMember && setShareDrafts((c) => ({ ...c, [selectedMember.stateId]: { ...selectedMember.shares } }))}
              onCopyToAll={copySelectedToAll}
              onNoteChange={(value) => selectedMember && setNoteDrafts((c) => ({ ...c, [selectedMember.stateId]: value }))}
              onSend={() => selectedMember && send(selectedMember)}
            />
          )}
        </div>
      ) : null}

      {record && !desk ? <ConfederationBudgetRequestHistory history={record.history} /> : null}
    </div>
  );

  if (desk) return body;
  return (
    <DashCard title="Budžetske preporuke republikama" meta="stvarno ulaganje · očekivanje KF · smjernice" className="confederation-budget-requests-card">
      {body}
    </DashCard>
  );
}

export default ConfederationBudgetRequestsCard;
