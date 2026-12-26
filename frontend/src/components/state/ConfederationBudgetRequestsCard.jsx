import { useEffect, useId, useState } from 'react';
import { useMultiplayer } from '../../context/MultiplayerContext';
import useBudgetRequestDrafts from '../../hooks/useBudgetRequestDrafts';
import { BUDGET_REQUEST_RULES_NOTE } from '../../utils/confederationBudgetRequestUi';
import { GameTabPanels, GameTabs, LoadingState, Tooltip } from '../ui';
import ConfederationBudgetBulkPanel from './ConfederationBudgetBulkPanel';
import ConfederationBudgetMemberList from './ConfederationBudgetMemberList';
import ConfederationBudgetMemberPanel from './ConfederationBudgetMemberPanel';
import ConfederationBudgetRequestHistory from './ConfederationBudgetRequestHistory';

const RULES_TOOLTIP = `${BUDGET_REQUEST_RULES_NOTE} Premijer KF šalje preporuke i sam uz svaki primijenjen budžet.`;

// Budžet republika (REQ-SW-874, REQ-SW-878, REQ-SW-1346, REQ-SW-1478): izaberi kome, upiši procente, pošalji.
function ConfederationBudgetRequestsCard({ simulationId, stateId, selectedMemberId = null }) {
  const { ownsState } = useMultiplayer();
  const canEdit = ownsState ? ownsState(Number(stateId)) : true;
  const groupId = useId();
  const requests = useBudgetRequestDrafts(simulationId, stateId);
  const { record, drafts, bulk, error, busy } = requests;
  const [activeId, setActiveId] = useState(selectedMemberId);
  const [mode, setMode] = useState('single');

  useEffect(() => {
    if (selectedMemberId != null) setActiveId(selectedMemberId);
  }, [selectedMemberId]);

  if (!record) return error ? <p className="form-message error" role="alert">{error}</p> : <LoadingState message="Učitavanje budžeta republika…" />;
  const members = record.members ?? [];
  const member = members.find((entry) => String(entry.stateId) === String(activeId)) ?? members.find((entry) => !entry.blockedReason) ?? members[0] ?? null;
  const common = { simulationId, stateId, canEdit, busy };
  const tabs = [
    { key: 'single', label: 'Jednoj republici' },
    { key: 'all', label: 'Svim republikama' },
    { key: 'history', label: 'Poslate preporuke', badge: record.history?.length || null }
  ];

  return (
    <div className="ks-kf-rec-desk">
      <div className="ks-kf-rec-toolbar">
        <GameTabs tabs={tabs} activeKey={mode} onChange={setMode} label="Budžet republika" groupId={groupId} />
        <p>Upiši koliko procenata budžeta republika daje svakoj kasi i pošalji.</p>
        <Tooltip content={RULES_TOOLTIP}>
          <button type="button" className="ks-kf-info-trigger" aria-label="Pravila budžetskih preporuka">Kako se primjenjuje?</button>
        </Tooltip>
      </div>
      {error ? <p className="form-message error ks-kf-rec-error" role="alert">{error}</p> : null}
      <GameTabPanels tabs={tabs} activeKey={mode} groupId={groupId} className="ks-kf-rec-panel">
        {mode === 'history' ? <div className="ks-kf-rec-history-pane"><ConfederationBudgetRequestHistory history={record.history} /></div> : (
          <div className="ks-kf-rec-split">
            <ConfederationBudgetMemberList members={members} selectedKey={mode === 'single' ? member?.stateId : undefined}
              onSelect={(entry) => { setActiveId(entry.stateId); setMode('single'); }} />
            {mode === 'all' ? (
              <ConfederationBudgetBulkPanel {...common} members={members} draft={bulk} onChange={requests.changeBulk}
                onTogglePot={requests.toggleBulkPot} onSendAll={requests.sendAll} />
            ) : (
              <ConfederationBudgetMemberPanel key={member?.stateId} {...common} member={member} draft={drafts[member?.stateId]}
                onChange={(changes) => requests.changeMember(member.stateId, changes)}
                onTogglePot={(pot) => requests.toggleMemberPot(member.stateId, pot)}
                onCopyToAll={() => { requests.copyToAll(member.stateId); setMode('all'); }} onSend={() => requests.send(member)} />
            )}
          </div>
        )}
      </GameTabPanels>
    </div>
  );
}

export default ConfederationBudgetRequestsCard;
