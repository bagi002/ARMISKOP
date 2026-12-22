import { useId, useState } from 'react';
import { GameTabPanels, GameTabs } from '../ui';
import StateActionQueue from './overview/StateActionQueue';
import StateSettlementCard from './overview/StateSettlementCard';
import StateStandingCard from './overview/StateStandingCard';
import StateTerritoryCard from './overview/StateTerritoryCard';
import StateTrendTiles from './overview/StateTrendTiles';

const BRIEF_TABS = [
  { key: 'decisions', label: 'Odluke' },
  { key: 'settlement', label: 'Obračun' },
  { key: 'standing', label: 'Ratovi i odnosi' }
];

function StateOverviewDesk({ queueProps, takeover, footer = null, moneyProps, standingProps, territoryProps, trends, onOpenSection }) {
  const groupId = useId();
  const [active, setActive] = useState('decisions');
  const tabs = [
    { ...BRIEF_TABS[0], badge: queueProps.items.length || null },
    ...BRIEF_TABS.slice(1)
  ];
  return (
    <div className="ks-state-work ks-state-overview">
      <div className="ks-state-map-column">
        <StateTerritoryCard {...territoryProps} onOpenSection={onOpenSection} />
        <StateTrendTiles trends={trends} onOpenSection={onOpenSection} />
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
