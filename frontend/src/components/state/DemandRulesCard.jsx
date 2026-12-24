import { useState } from 'react';
import { describeDemandRule } from '../../../../shared/confederation/demandRulePolicy.js';
import { removeDemandRule, setDemandRuleActive } from '../../api/demandRulesApi';
import { useMultiplayer } from '../../context/MultiplayerContext';
import useRetryableRecord from '../../hooks/useRetryableRecord';
import { EMPTY_DRAFT } from '../../utils/demandRulesUi';
import { screenRecords } from '../../utils/screenRecords';
import DemandRuleForm from '../government/DemandRuleForm';
import { Chip, DataTable, GameButton, ViewState } from '../ui';
import DashCard from './DashCard';

function buildColumns({ busy, onToggle, onRemove }) {
  return [
    { key: 'memberName', label: 'Važi za', rowHeader: true, render: (rule) => rule.memberName ?? 'Sve republike' },
    { key: 'text', label: 'Pravilo', longText: true, render: describeDemandRule },
    { key: 'isActive', label: 'Stanje', render: (rule) => <Chip tone={rule.isActive ? 'green' : 'neutral'}>{rule.isActive ? 'Uključeno' : 'Ugašeno'}</Chip> },
    {
      key: 'actions', label: 'Radnje', render: (rule) => {
        const scope = rule.memberName ?? 'sve republike';
        return (
          <span className="demand-rule-row-actions">
            <GameButton size="small" disabled={busy} aria-label={`${rule.isActive ? 'Ugasi' : 'Uključi'} pravilo: ${scope}`} onClick={() => onToggle(rule)}>{rule.isActive ? 'Ugasi' : 'Uključi'}</GameButton>
            <GameButton size="small" variant="ghost" disabled={busy} aria-label={`Obriši pravilo: ${scope}`} onClick={() => onRemove(rule)}>Obriši</GameButton>
          </span>
        );
      }
    }
  ];
}

// Spisak svih trajnih pravila konfederacije (REQ-SW-1444) uz pravila republika; svako se gasi jednim klikom.
function DemandRulesCard({ simulationId, stateId }) {
  const { ownsState } = useMultiplayer();
  const { record, error, isLoading, reload, setRecord } = useRetryableRecord(screenRecords.demandRules(simulationId, stateId));
  const [isAdding, setIsAdding] = useState(false);
  const [action, setAction] = useState({ busy: false, error: '' });
  if (ownsState && !ownsState(Number(stateId))) return null;
  const run = async (request) => {
    setAction({ busy: true, error: '' });
    try {
      setRecord(await request());
      setAction({ busy: false, error: '' });
    } catch (failure) {
      setAction({ busy: false, error: failure.message });
    }
  };
  const columns = buildColumns({
    busy: action.busy,
    onToggle: (rule) => run(() => setDemandRuleActive(simulationId, stateId, rule.id, !rule.isActive)),
    onRemove: (rule) => run(() => removeDemandRule(simulationId, stateId, rule.id))
  });
  const save = (next) => {
    setRecord(next);
    setIsAdding(false);
  };
  const add = <GameButton size="small" onClick={() => setIsAdding(true)}>Dodaj pravilo</GameButton>;
  return (
    <DashCard title="Trajna pravila za zahtjeve" meta="doprinos republika" className="demand-rules-card">
      <p className="ui-muted">Pravilo odgovara umjesto tebe čim republika zatraži drugačiji doprinos. Pravilo jedne republike ima prednost nad opštim. Šta je odgovoreno piše u izvještaju poteza.</p>
      <ViewState isLoading={isLoading} error={error} hasData={Boolean(record)} onRetry={reload} errorTitle="Trajna pravila nisu učitana" loadingMessage="Učitavanje trajnih pravila…">
        {() => (
          <>
            {record.rules.length || !isAdding ? <DataTable columns={columns} rows={record.rules} label="Trajna pravila" emptyTitle="Nema trajnih pravila"
              emptyMessage="Svaki zahtjev republike sada stiže tebi." emptyAction={record.members.length ? add : null} /> : null}
            {isAdding ? <DemandRuleForm simulationId={simulationId} stateId={stateId} members={record.members} initial={EMPTY_DRAFT} onSaved={save} onCancel={() => setIsAdding(false)} />
              : record.rules.length ? <div className="demand-rule-offer">{add}</div> : null}
          </>
        )}
      </ViewState>
      {action.error ? <p className="form-message error" role="alert">{action.error}</p> : null}
    </DashCard>
  );
}

export default DemandRulesCard;
