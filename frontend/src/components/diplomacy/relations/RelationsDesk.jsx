import { useId } from 'react';
import { useRelationsDeskParams } from '../../../hooks/useRelationsParams';
import { ModuleBar } from '../../komanda';
import { GameTabPanels, GameTabs } from '../../ui';
import RelationsPanel from './RelationsPanel';
import RelationsRegistry from './RelationsRegistry';
import RelationsTalkDesk from './RelationsTalkDesk';

// Kartice Odnosa (REQ-SW-1364, REQ-SW-1477): Države, Konfederacija (za konfederaciju i njene članice), Pregovori i Arhiva.
// Sporazumi, ambasada i sunarodnici su odjeljci dosijea države.
// Raspuštanje konfederacije stoji u traci modula na svim karticama (REQ-SW-1348), umjesto reda iznad registra i
// zasebne kartice sa istim dugmetom.
function RelationsDesk({ simulationId, stateId, view, canAct, handlers, dissolution }) {
  const groupId = useId();
  const address = useRelationsDeskParams(canAct);
  const { panel, update } = address;
  const { attention, record, names, context } = view;
  const hasConfederation = Boolean(record.confederationMembership || record.confederationMembers);
  const tabs = [
    { key: 'states', label: 'Države' },
    ...(hasConfederation ? [{ key: 'confederation', label: 'Konfederacija' }] : []),
    { key: 'talks', label: 'Pregovori', badge: attention.total || null },
    { key: 'archive', label: 'Arhiva' }
  ];
  const active = tabs.find((entry) => entry.key === panel)?.key ?? 'states';

  return (
    <div className="ks-relations-layout">
      <ModuleBar className="ks-relations-bar" tabs={<GameTabs tabs={tabs} activeKey={active} onChange={(key) => update({ panel: key })} label="Odnosi" groupId={groupId} />}>
        {dissolution}
      </ModuleBar>
      <GameTabPanels tabs={tabs} activeKey={active} groupId={groupId} className="ks-relations-content">
        {active === 'confederation' || active === 'archive' ? (
          <div className="ks-relations-sheet">
            <RelationsPanel panel={panel} simulationId={simulationId} stateId={stateId} record={record}
              names={names} cityNames={context.cityNames} access={context.access} canAct={canAct} onChanged={handlers.reload} />
          </div>
        ) : active === 'talks' ? (
          <RelationsTalkDesk simulationId={simulationId} stateId={stateId} view={{ ...view, update }} canAct={canAct} />
        ) : (
          <RelationsRegistry simulationId={simulationId} stateId={stateId} record={record} context={context} canAct={canAct} address={address}
            onAction={handlers.openForm} onCancelAlliance={handlers.cancelAlliance} onChanged={handlers.reload} />
        )}
      </GameTabPanels>
    </div>
  );
}

export default RelationsDesk;
