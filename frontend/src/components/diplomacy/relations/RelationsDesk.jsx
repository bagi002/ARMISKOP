import { useId } from 'react';
import { GameTabPanels, GameTabs } from '../../ui';
import RelationsPanel from './RelationsPanel';
import RelationsRegistry from './RelationsRegistry';
import RelationsTalkDesk from './RelationsTalkDesk';

function RelationsDesk({ simulationId, stateId, view, canAct, handlers, dissolution }) {
  const groupId = useId();
  const { panel, update, attention, record, names, context, tabs } = view;
  const [states, ...others] = tabs;
  const panels = [
    states,
    { key: 'talks', label: 'Pregovori', badge: attention.total || null },
    { key: 'treaties', label: 'Sporazumi' },
    ...others.map((tab) => tab.key === 'archive' ? { ...tab, label: 'Arhiva' } : tab),
    dissolution ? { key: 'dissolution', label: 'Raspuštanje KF' } : null
  ].filter(Boolean);
  const active = panels.find((entry) => entry.key === panel)?.key ?? states.key;
  const openPanel = (key) => update({ panel: key });

  return (
    <div className="ks-relations-layout">
      <div className="ks-relations-nav">
        <GameTabs tabs={panels} activeKey={active} onChange={openPanel} label="Odnosi" groupId={groupId} />
      </div>
      <GameTabPanels tabs={panels} activeKey={active} groupId={groupId} className="ks-relations-content">
        {active === 'states' ? (
          <div className="ks-relations-layout">
            <div className="ks-relations-dissolution">{dissolution}</div>
            <RelationsRegistry simulationId={simulationId} stateId={stateId} record={record} context={context} canAct={canAct}
              onAction={handlers.openForm} onCancelAlliance={handlers.cancelAlliance} />
          </div>
        ) : active === 'talks' ? (
          <RelationsTalkDesk simulationId={simulationId} stateId={stateId} view={view} canAct={canAct} />
        ) : (
          <div className={'ks-relations-sheet' + (active === 'dissolution' ? ' ks-plate ks-kin-detail' : '')}>
            {active === 'dissolution' ? dissolution : (
              <RelationsPanel desk panel={active} simulationId={simulationId} stateId={stateId} record={record}
                names={names} cityNames={context.cityNames} access={context.access} canAct={canAct}
                busy={context.busy} onCancelAlliance={handlers.cancelAlliance} onChanged={handlers.reload} />
            )}
          </div>
        )}
      </GameTabPanels>
    </div>
  );
}

export default RelationsDesk;
