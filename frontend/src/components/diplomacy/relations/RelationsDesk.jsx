import { useId } from 'react';
import { ModuleBar } from '../../komanda';
import { GameTabPanels, GameTabs } from '../../ui';
import RelationsPanel from './RelationsPanel';
import RelationsRegistry from './RelationsRegistry';
import RelationsTalkDesk from './RelationsTalkDesk';

// Raspuštanje konfederacije stoji u traci modula na svim karticama (REQ-SW-1348), umjesto reda iznad registra i
// zasebne kartice sa istim dugmetom.
function RelationsDesk({ simulationId, stateId, view, canAct, handlers, dissolution }) {
  const groupId = useId();
  const { panel, update, attention, record, names, context, tabs } = view;
  const [states, ...others] = tabs;
  const panels = [
    states,
    { key: 'talks', label: 'Pregovori', badge: attention.total || null },
    { key: 'treaties', label: 'Sporazumi' },
    ...others.map((tab) => tab.key === 'archive' ? { ...tab, label: 'Arhiva' } : tab)
  ];
  const active = panels.find((entry) => entry.key === panel)?.key ?? states.key;
  const openPanel = (key) => update({ panel: key });

  return (
    <div className="ks-relations-layout">
      <ModuleBar className="ks-relations-bar" tabs={<GameTabs tabs={panels} activeKey={active} onChange={openPanel} label="Odnosi" groupId={groupId} />}>
        {dissolution}
      </ModuleBar>
      <GameTabPanels tabs={panels} activeKey={active} groupId={groupId} className="ks-relations-content">
        {active === 'states' ? (
          <RelationsRegistry simulationId={simulationId} stateId={stateId} record={record} context={context} canAct={canAct}
            onAction={handlers.openForm} onCancelAlliance={handlers.cancelAlliance} />
        ) : active === 'talks' ? (
          <RelationsTalkDesk simulationId={simulationId} stateId={stateId} view={view} canAct={canAct} />
        ) : (
          <div className="ks-relations-sheet">
            <RelationsPanel desk panel={active} simulationId={simulationId} stateId={stateId} record={record}
              names={names} cityNames={context.cityNames} access={context.access} canAct={canAct}
              busy={context.busy} onCancelAlliance={handlers.cancelAlliance} onChanged={handlers.reload} />
          </div>
        )}
      </GameTabPanels>
    </div>
  );
}

export default RelationsDesk;
