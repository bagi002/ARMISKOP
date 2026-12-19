import { useId, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ministryReturnPath } from '../../../utils/diplomacyNavigationUi';
import useRelationsParams from '../../../hooks/useRelationsParams';
import { stateNameMap } from '../../../utils/diplomacyUi';
import { splitProposals } from '../../../utils/multiplayerOwnershipUi';
import { buildAttention } from '../../../utils/relationsBriefUi';
import KinSupportCard from '../../kin/KinSupportCard';
import { GameButton, GameTabPanels, GameTabs } from '../../ui';
import ConfederationOverviewPanel from '../confederation/ConfederationOverviewPanel';
import MemberConfederationPanel from '../confederation/MemberConfederationPanel';
import StateRelationsDirectory from '../StateRelationsDirectory';
import RelationsArchive from './RelationsArchive';
import RelationsAttention from './RelationsAttention';
import RelationsBrief from './RelationsBrief';
import RelationsEmbassies from './RelationsEmbassies';

function buildTabs(record, canAct) {
  return [
    { key: 'states', label: 'Drzave' },
    record.confederationMembership || record.confederationMembers
      ? { key: 'confederation', label: record.confederationMembership ? 'Konfederacija' : 'Clanice', badge: record.confederationMembership ? null : record.confederationMembers.members.length }
      : null,
    { key: 'embassies', label: 'Ambasade', badge: record.hostedEmbassies?.length || null, hint: 'Broj stranih ambasada u ovoj drzavi' },
    canAct ? { key: 'kin', label: 'Sunarodnici' } : null,
    { key: 'archive', label: 'Istorija' }
  ].filter(Boolean);
}

// Raspored kartice Odnosi: stanje i sta ceka gore, ispod jedan tab odjednom (REQ-SW-680).
function RelationsWorkspace({ simulationId, stateId, record, access, canAct, busy, handlers }) {
  const { panel, update } = useRelationsParams();
  const [params] = useSearchParams();
  const returnTo = ministryReturnPath(params, simulationId);
  const groupId = useId();
  const names = useMemo(() => stateNameMap(record.states, record.formerStates), [record]);
  const cityNames = useMemo(() => new Map((record.ultimatumOptions?.cities ?? []).map((city) => [city.id, city.name])), [record]);
  const proposals = access.player ? splitProposals(access.status?.proposals ?? [], access.player.id).awaitingMe.length : 0;
  const attention = buildAttention(stateId, record, { proposals, isOwn: canAct });
  const tabs = buildTabs(record, canAct);
  const active = tabs.find((tab) => tab.key === panel)?.key ?? 'states';
  const context = {
    names, cityNames, access, busy, onAnswerOffer: handlers.answerOffer, onAnswerUnification: handlers.answerUnification
  };

  return (
    <div className="sc-stack rel-page">
      {returnTo ? <div><GameButton to={returnTo}>Nazad na diplomatiju</GameButton></div> : null}
      <div className="rel-overview">
        <RelationsBrief simulationId={simulationId} stateId={stateId} record={record} names={names}
          onSelectState={(id) => update({ panel: 'states', with: id, filter: null, q: null })}
          onOpenConfederation={() => update({ panel: 'confederation' })} />
        <RelationsAttention simulationId={simulationId} attention={attention} isOwn={canAct} context={context} />
      </div>
      <GameTabs groupId={groupId} label="Odnosi" tabs={tabs} activeKey={active} onChange={(key) => update({ panel: key })} />
      <GameTabPanels tabs={tabs} groupId={groupId} activeKey={active}>
        {active === 'states' ? (
          <StateRelationsDirectory {...record} simulationId={simulationId} stateId={stateId} names={names}
            awaiting={canAct ? record.awaiting : null} canAct={canAct} busy={busy}
            onAction={handlers.openForm} onCancelAlliance={handlers.cancelAlliance} />
        ) : null}
        {active === 'confederation' && record.confederationMembership ? (
          <MemberConfederationPanel simulationId={simulationId} stateId={stateId}
            membership={record.confederationMembership} members={record.confederationMembers}
            canAct={canAct} onChanged={handlers.reload} />
        ) : null}
        {active === 'confederation' && !record.confederationMembership ? (
          <ConfederationOverviewPanel simulationId={simulationId} stateId={stateId} record={record.confederationMembers} />
        ) : null}
        {active === 'embassies' ? (
          <RelationsEmbassies simulationId={simulationId} stateId={stateId} record={record} access={access} canAct={canAct}
            onChanged={handlers.reload} />
        ) : null}
        {active === 'kin' ? <KinSupportCard simulationId={simulationId} stateId={stateId} /> : null}
        {active === 'archive' ? <RelationsArchive record={record} names={names} cityNames={cityNames} access={access} /> : null}
      </GameTabPanels>
    </div>
  );
}

export default RelationsWorkspace;
