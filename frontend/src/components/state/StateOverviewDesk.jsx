import { useId, useState } from 'react';
import StateDevelopmentCard from './development/StateDevelopmentCard';
import { GameTabPanels, GameTabs } from '../ui';
import StateActionQueue from './overview/StateActionQueue';
import StateSettlementCard from './overview/StateSettlementCard';
import StateStandingCard from './overview/StateStandingCard';
import StateTrendTiles from './overview/StateTrendTiles';

const BRIEF_TABS = [
  { key: 'decisions', label: 'Odluke' },
  { key: 'settlement', label: 'Obračun' },
  { key: 'standing', label: 'Ratovi i odnosi' }
];

function StateOverviewDesk({ queueProps, takeover, footer = null, moneyProps, standingProps, developmentProps, trends, onOpenSection }) {
  const groupId = useId();
  const [active, setActive] = useState('decisions');
  const [metricKey, setMetricKey] = useState('population');
  const tabs = [
    { ...BRIEF_TABS[0], badge: queueProps.items.length || null },
    ...BRIEF_TABS.slice(1)
  ];
  return (
    <div className="ks-state-work ks-state-overview">
      <div className="ks-state-map-column">
        <StateDevelopmentCard {...developmentProps} metricKey={metricKey} onOpenSection={onOpenSection} />
        <StateTrendTiles trends={trends} selectedKey={metricKey} onSelect={setMetricKey} onOpenSection={onOpenSection} />
      </div>
      <aside className="ks-plate ks-state-brief" aria-label="Stanje i odluke države">
        <GameTabs tabs={tabs} groupId={groupId} label="Stanje i odluke države" activeKey={active} onChange={setActive} />
        <GameTabPanels tabs={tabs} groupId={groupId} activeKey={active}>
          {active === 'decisions' ? <StateActionQueue {...queueProps} desk>{takeover}</StateActionQueue> : null}
          {active === 'settlement' ? <StateSettlementCard {...moneyProps} /> : null}
          {active === 'standing' ? <StateStandingCard {...standingProps} /> : null}
        </GameTabPanels>
        {footer}
      </aside>
    </div>
  );
}

export default StateOverviewDesk;
