import { useId, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { dossierReturnLabel, ministryReturnPath } from '../../../utils/diplomacyNavigationUi';
import useRelationsParams from '../../../hooks/useRelationsParams';
import { stateNameMap } from '../../../utils/diplomacyUi';
import { splitProposals } from '../../../utils/multiplayerOwnershipUi';
import { buildAttention } from '../../../utils/relationsBriefUi';
import { EmptyState, GameButton, GameTabPanels, GameTabs } from '../../ui';
import OfferList from '../OfferList';
import UnificationOfferList from '../UnificationOfferList';
import StateRelationsDirectory from '../StateRelationsDirectory';
import RelationsAttention from './RelationsAttention';
import RelationsBrief from './RelationsBrief';
import RelationsDesk from './RelationsDesk';
import RelationsPanel, { buildRelationsTabs } from './RelationsPanel';

// Postojeći raspored kartice Odnosi: stanje i sta ceka gore, ispod jedan tab odjednom (REQ-SW-680).
function RelationsClassic({ simulationId, stateId, view, canAct, busy, handlers }) {
  const { record, names, context, attention, returnTo, panel, update, tabs } = view;
  const groupId = useId();
  const [params] = useSearchParams();
  const offerId = params.get('offer');
  const unificationId = params.get('unification');
  const offer = (record.offers ?? []).find((entry) => String(entry.id) === offerId);
  const unification = (record.unifications ?? []).find((entry) => String(entry.id) === unificationId);
  const visibleTabs = panel === 'talks' ? [tabs[0], { key: 'talks', label: 'Pregovori' }, ...tabs.slice(1)] : tabs;
  const active = visibleTabs.find((tab) => tab.key === panel)?.key ?? 'states';
  return (
    <div className="sc-stack rel-page">
      {returnTo ? <div><GameButton to={returnTo}>{dossierReturnLabel(returnTo)}</GameButton></div> : null}
      <div className="rel-overview">
        <RelationsBrief simulationId={simulationId} stateId={stateId} record={record} names={names}
          onSelectState={(id) => update({ panel: 'states', with: id, filter: null, q: null })}
          onOpenConfederation={() => update({ panel: 'confederation' })} />
        <RelationsAttention simulationId={simulationId} attention={attention} isOwn={canAct} context={canAct ? context : { ...context, access: null }} />
      </div>
      <GameTabs groupId={groupId} label="Odnosi" tabs={visibleTabs} activeKey={active} onChange={(key) => update({ panel: key })} />
      <GameTabPanels tabs={visibleTabs} groupId={groupId} activeKey={active}>
        {active === 'states' ? (
          <StateRelationsDirectory {...record} simulationId={simulationId} stateId={stateId} names={names}
            awaiting={canAct ? record.awaiting : null} canAct={canAct} busy={busy}
            onAction={handlers.openForm} onCancelAlliance={handlers.cancelAlliance} />
        ) : null}
        {active === 'talks' ? (
          offer ? <OfferList offers={[offer]} names={names} cityNames={context.cityNames} access={canAct ? context.access : null}
            busy={busy} selectedId={offerId} onAnswer={context.onAnswerOffer} /> :
            unification ? <UnificationOfferList offers={[unification]} access={canAct ? context.access : null}
              busy={busy} selectedId={unificationId} onAnswer={context.onAnswerUnification} /> :
              (offerId || unificationId) ? <EmptyState title="Ponuda nije dostupna" /> : null
        ) : null}
        <RelationsPanel panel={active} simulationId={simulationId} stateId={stateId} record={record} names={names}
          cityNames={context.cityNames} access={context.access} canAct={canAct} onChanged={handlers.reload} />
      </GameTabPanels>
    </div>
  );
}

// Isti podaci, adresa i radnje za oba prikaza; `desk` bira Komandni sto (REQ-SW-1285), koji kartice i stare adrese
// tumači sam (REQ-SW-1364).
function RelationsWorkspace({ simulationId, stateId, record, access, canAct, busy, handlers, desk = false, dissolution = null }) {
  const { panel, update } = useRelationsParams();
  const [params] = useSearchParams();
  const names = useMemo(() => stateNameMap(record.states, record.formerStates), [record]);
  const cityNames = useMemo(() => new Map((record.ultimatumOptions?.cities ?? []).map((city) => [city.id, city.name])), [record]);
  const proposals = access.player ? splitProposals(access.status?.proposals ?? [], access.player.id).awaitingMe.length : 0;
  const view = {
    record, names, panel, update,
    attention: buildAttention(stateId, record, { proposals, isOwn: canAct }),
    returnTo: ministryReturnPath(params, simulationId),
    tabs: buildRelationsTabs(record, canAct),
    context: { names, cityNames, access, busy, onAnswerOffer: handlers.answerOffer, onAnswerUnification: handlers.answerUnification }
  };
  const Layout = desk ? RelationsDesk : RelationsClassic;
  return <Layout simulationId={simulationId} stateId={stateId} view={view} canAct={canAct} busy={busy} handlers={handlers} dissolution={dissolution} />;
}

export default RelationsWorkspace;
