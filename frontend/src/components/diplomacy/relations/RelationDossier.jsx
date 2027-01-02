import { useId } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { confederationTreatyBlock } from '../../../utils/diplomacyLimitsUi';
import { buildPairHistory } from '../../../utils/relationsBriefUi';
import { describeDossierFacts, signedEffect, signedRelation } from '../../../utils/relationsDeskUi';
import { stateRelationsHref } from '../../../utils/diplomacyNavigationUi';
import { buildDossierSections } from '../../../utils/relationsSectionsUi';
import { involvesPair } from '../../../utils/relationsUi';
import KinStateSection from '../../kin/KinStateSection';
import { Dossier, ReadOnlyNote } from '../../komanda';
import { GameButton, GameTabPanels, GameTabs } from '../../ui';
import DossierEmbassySection from './DossierEmbassySection';
import DossierHistorySection from './DossierHistorySection';
import DossierRelationSection from './DossierRelationSection';
import DossierTreatySection from './DossierTreatySection';
import RelationActions from './RelationActions';

function closedBetween(stateId, otherId, data) {
  return {
    treaties: (data.treaties ?? []).filter((entry) => entry.status !== 'active' && involvesPair(entry.stateAId, entry.stateBId, stateId, otherId)),
    offers: (data.offers ?? []).filter((entry) => entry.status !== 'pending' && involvesPair(entry.fromStateId, entry.toStateId, stateId, otherId)),
    unifications: (data.unifications ?? []).filter((entry) => entry.status !== 'pending' && involvesPair(entry.hostStateId, entry.absorbedStateId, stateId, otherId))
  };
}

// Dosije izabrane države u Komandnom stolu (REQ-SW-1285, REQ-SW-1364): sve o jednoj državi na jednom mjestu, u
// odjeljcima Odnos, Sporazumi, Ambasada, Sunarodnici i Istorija. Izabrani odjeljak ostaje pri prelasku na drugu državu.
function RelationDossier({
  simulationId, stateId, row, data, context, canAct, answered, next, section, hostedSenderId, kin, steps = [],
  onSection, onStep, onAction, onCancelAlliance, onChanged
}) {
  const groupId = useId();
  const { names, access, busy, cityNames } = context;
  const { pathname, search } = useLocation();
  const offerHref = (offer, kind) => stateRelationsHref(simulationId, stateId, {
    [kind]: offer.id, returnTo: pathname + search
  });
  const facts = describeDossierFacts(row);
  const history = buildPairHistory(stateId, row.stateId, data.pairEvents ?? []);
  const sections = buildDossierSections(row, { canAct, historyCount: history.length });
  const active = sections.find((entry) => entry.key === section)?.key ?? 'relation';
  const isCalm = !row.awaitingCount && !row.sentCount;
  const offer = () => onAction('treaty', row.stateId);
  // Članica i njena konfederacija ne sklapaju sporazume (REQ-SW-1542).
  const treatyBlock = confederationTreatyBlock(data.diplomacyLimits, row.stateId);
  const offerButton = canAct && isCalm && !treatyBlock ? <GameButton disabled={busy} onClick={offer}>Ponudi sporazum</GameButton> : null;
  // „Ponudi sporazum“ je jednom u dosijeu: u mirnom Odnosu i u Sporazumima već stoji u samom odjeljku.
  const hasOwnOffer = active === 'treaties' || (active === 'relation' && isCalm);
  const actions = canAct ? (
    <RelationActions simulationId={simulationId} stateId={stateId} row={row} canAct busy={busy} access={access} onAction={onAction}
      onOpenEmbassy={() => onSection('embassy')} offerVariant={hasOwnOffer || treatyBlock ? null : 'secondary'}
      unification={(data.unificationOptions ?? []).find((option) => option.stateId === row.stateId)} />
  ) : <ReadOnlyNote>Ponude šalje samo vlasnik ove države.</ReadOnlyNote>;

  return (
    <Dossier title={row.name} label={`Odnos sa državom ${row.name}`} color={row.color} score={signedRelation(row.value)} scoreNote={row.change ? `${signedEffect(row.change)} po potezu` : null}
      heading={<Link to={`/simulations/${simulationId}/states/${row.stateId}?tab=relations`}>{row.name}</Link>}
      subtitle={<>{facts.level}{facts.tags.map((tag) => <span key={tag.text} className={`ks-tone-${tag.tone}`}> {tag.text}.</span>)}</>} actions={actions}
      nav={<GameTabs tabs={sections} activeKey={active} onChange={onSection} label={`Dosije: ${row.name}`} groupId={groupId} />}>
      <GameTabPanels tabs={sections} activeKey={active} groupId={groupId}>
        {active === 'relation' ? (
          <DossierRelationSection {...{ simulationId, stateId, row, data, context, canAct, answered, next, offerHref, offerButton, history, steps, onStep }} />
        ) : null}
        {active === 'treaties' ? (
          <DossierTreatySection {...{ simulationId, row, names, access, canAct, busy, stateId, treatyBlock, onCancelAlliance }} onOffer={offer} />
        ) : null}
        {active === 'embassy' ? (
          <DossierEmbassySection {...{ simulationId, stateId, row, access, canAct, onChanged }} isHostedOpen={hostedSenderId === row.stateId} />
        ) : null}
        {active === 'kin' ? <KinStateSection simulationId={simulationId} row={row} kin={kin} onChanged={onChanged} /> : null}
        {active === 'history' ? (
          <DossierHistorySection history={history} closed={closedBetween(stateId, row.stateId, data)} names={names} cityNames={cityNames} />
        ) : null}
      </GameTabPanels>
    </Dossier>
  );
}

export default RelationDossier;
