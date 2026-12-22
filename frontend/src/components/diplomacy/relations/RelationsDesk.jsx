import { useId } from 'react';
import { useRelationsDeskParams } from '../../../hooks/useRelationsParams';
import { ModuleBar } from '../../komanda';
import { GameButton, GameTabPanels, GameTabs } from '../../ui';
import RelationsPanel from './RelationsPanel';
import RelationsRegistry from './RelationsRegistry';
import RelationsTalkDesk from './RelationsTalkDesk';

// Tri kartice Odnosa (REQ-SW-1364): Države, Pregovori i Arhiva. Sporazumi, ambasada i sunarodnici su odjeljci dosijea
// države, a registar članica se otvara dugmetom u traci i pripada kartici Države.
// Raspuštanje konfederacije stoji u traci modula na svim karticama (REQ-SW-1348), umjesto reda iznad registra i
// zasebne kartice sa istim dugmetom.
function RelationsDesk({ simulationId, stateId, view, canAct, handlers, dissolution }) {
  const groupId = useId();
  const address = useRelationsDeskParams(canAct);
  const { panel, update } = address;
  const { attention, record, names, context } = view;
  const tabs = [
    { key: 'states', label: 'Države' },
    { key: 'talks', label: 'Pregovori', badge: attention.total || null },
    { key: 'archive', label: 'Arhiva' }
  ];
  const active = tabs.find((entry) => entry.key === panel)?.key ?? 'states';
  const { confederationMembership: membership, confederationMembers: members } = record;
  const hasConfederation = Boolean(membership || members);
  const isConfederationOpen = hasConfederation && panel === 'confederation';
  const openPanel = (key) => update({ panel: key });

  return (
    <div className="ks-relations-layout">
      <ModuleBar className="ks-relations-bar" tabs={<GameTabs tabs={tabs} activeKey={active} onChange={openPanel} label="Odnosi" groupId={groupId} />}>
        {hasConfederation ? (
          <GameButton size="small" onClick={() => openPanel(isConfederationOpen ? 'states' : 'confederation')}>
            {isConfederationOpen ? 'Nazad na registar država' : membership ? 'Konfederacija: prava i članice' : `Registar članica (${members.members.length})`}
          </GameButton>
        ) : null}
        {dissolution}
      </ModuleBar>
      <GameTabPanels tabs={tabs} activeKey={active} groupId={groupId} className="ks-relations-content">
        {isConfederationOpen || active === 'archive' ? (
          <div className="ks-relations-sheet">
            <RelationsPanel desk panel={panel} simulationId={simulationId} stateId={stateId} record={record}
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
