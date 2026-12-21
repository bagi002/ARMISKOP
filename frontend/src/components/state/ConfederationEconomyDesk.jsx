import { useId } from 'react';
import { useSearchParams } from 'react-router-dom';
import { confederationDeskPath } from '../../utils/confederationDeskUi';
import { formatEur } from '../../utils/cityEconomyUi';
import { ErrorState, GameButton, GameTabPanels, GameTabs, StatTile } from '../ui';
import ConfederationBudgetRequestsCard from './ConfederationBudgetRequestsCard';
import ConfederationContributionsCard from './ConfederationContributionsCard';
import ConfederationRulesCard from './ConfederationRulesCard';

const TABS = [
  { key: 'contributions', label: 'Doprinosi' },
  { key: 'rules', label: 'Pravila republika' },
  { key: 'recommendations', label: 'Budžetske preporuke' }
];

function ConfederationEconomyDesk({ simulationId, stateId, record, onChanged, refreshError, isLoading, onReturnToLedger }) {
  const [params, setParams] = useSearchParams();
  const groupId = useId();
  const members = record.confederationMembers ?? [];
  const active = TABS.find(({ key }) => key === params.get('kfEconomy'))?.key ?? TABS[0].key;
  const memberId = params.get('kfMember');
  const selected = members.find(({ stateId: id }) => String(id) === memberId);
  const select = (key) => setParams((current) => {
    const next = new URLSearchParams(current);
    next.set('kfEconomy', key);
    return next;
  }, { replace: true });

  const renderPanel = (key) => {
    if (key === 'rules') return <ConfederationRulesCard simulationId={simulationId} stateId={stateId} selectedMemberId={memberId} />;
    if (key === 'recommendations') return <ConfederationBudgetRequestsCard desk simulationId={simulationId} stateId={stateId} selectedMemberId={memberId} />;
    return <ConfederationContributionsCard desk simulationId={simulationId} stateId={stateId} members={members}
      contributionsTotal={record.confederationContributionsTotal ?? 0} selectedMemberId={memberId} onChanged={onChanged} />;
  };

  return (
    <div className="ks-kf-economy">
      <header className="ks-kf-economy-head ks-plate">
        <div>
          <h2>Finansije konfederacije</h2>
          {onReturnToLedger ? <GameButton size="small" onClick={onReturnToLedger}>Nazad na stavku u Knjizi</GameButton> : null}
          <GameButton size="small" to={confederationDeskPath(simulationId, stateId, 'members', selected?.stateId)}>
            {selected ? `Zahtjevi · ${selected.name}` : 'Zahtjevi članica'}
          </GameButton>
        </div>
        <StatTile label="Procjena priliva od članica" value={formatEur(record.confederationContributionsTotal ?? 0)} />
        <StatTile label="Članice" value={members.length} />
      </header>
      <div className="ks-economy-nav">
        <GameTabs tabs={TABS} groupId={groupId} activeKey={active} onChange={select} label="Finansije konfederacije" />
      </div>
      {refreshError ? <ErrorState compact title="Prikazani su posljednji dostupni podaci" message={refreshError}
        onRetry={onChanged} isRetrying={isLoading} /> : null}
      <GameTabPanels tabs={TABS} groupId={groupId} activeKey={active} renderPanel={renderPanel}
        className={`ks-kf-finance-panel ks-plate ${active === 'recommendations' ? 'is-rec-desk' : 'ks-scroll'}`} />
    </div>
  );
}

export default ConfederationEconomyDesk;
