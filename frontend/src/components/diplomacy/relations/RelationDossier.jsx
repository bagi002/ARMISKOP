import { Link, useLocation } from 'react-router-dom';
import { buildPairHistory } from '../../../utils/relationsBriefUi';
import { describeDossierFacts, signedEffect, signedRelation } from '../../../utils/relationsDeskUi';
import { stateRelationsHref } from '../../../utils/diplomacyNavigationUi';
import { involvesPair } from '../../../utils/relationsUi';
import { Dossier, DossierSection, ReadOnlyNote } from '../../komanda';
import { GameButton } from '../../ui';
import DossierOffers from './DossierOffers';
import { DossierEvents, DossierForecast, DossierTreaties } from './DossierRecord';
import RelationActions from './RelationActions';

function ConflictSection({ simulationId, row, data, stateId, names }) {
  const ids = new Set([...(row.warIds ?? []), ...(row.sharedWarIds ?? []), ...(row.confederationWarIds ?? [])]);
  const wars = [...(data.wars ?? []), ...(data.confederationWars ?? [])].filter((war) => ids.has(war.warId));
  const belli = (data.casusBelli ?? []).filter((entry) => involvesPair(entry.holderStateId, entry.againstStateId, stateId, row.stateId));
  if (!wars.length && !belli.length) return null;
  return (
    <DossierSection title={wars.length ? 'Rat i povodi' : 'Povod za rat'}>
      <ul className="ks-list">
        {wars.map((war) => <li key={war.warId}><Link to={`/simulations/${simulationId}/wars/${war.warId}`}>{war.name}</Link><b>od poteza {war.startTurn}</b></li>)}
        {belli.map((entry) => (
          <li key={`${entry.holderStateId}:${entry.turnNumber}`}>
            <span>{names.get(entry.holderStateId)} protiv {names.get(entry.againstStateId)}<small>{entry.reason}</small></span><b>potez {entry.turnNumber}</b>
          </li>
        ))}
      </ul>
    </DossierSection>
  );
}

// Dosije izabrane države u Komandnom stolu (REQ-SW-1285): prvo ono što čeka odluku, pa šta važi i šta se dešavalo.
// Podaci i radnje su isti kao u RelationDetail i redu postojeće liste.
function RelationDossier({ simulationId, stateId, row, data, context, canAct, answered, next, onAction, onCancelAlliance }) {
  const { names, access, busy } = context;
  const { pathname, search } = useLocation();
  const offerHref = (offer, kind) => stateRelationsHref(simulationId, stateId, {
    [kind]: offer.id, returnTo: pathname + search
  });
  const facts = describeDossierFacts(row);
  const isCalm = !row.awaitingCount && !row.sentCount;
  const offerButton = canAct && isCalm ? <GameButton disabled={busy} onClick={() => onAction('treaty', row.stateId)}>Ponudi sporazum</GameButton> : null;
  const actions = canAct ? (
    <RelationActions simulationId={simulationId} stateId={stateId} row={row} canAct busy={busy} access={access} onAction={onAction}
      offerVariant={isCalm ? null : 'secondary'} unification={(data.unificationOptions ?? []).find((option) => option.stateId === row.stateId)} />
  ) : <ReadOnlyNote>Ponude šalje samo vlasnik ove države.</ReadOnlyNote>;

  return (
    <Dossier title={row.name} label={`Odnos sa državom ${row.name}`} color={row.color} score={signedRelation(row.value)} scoreNote={row.change ? `${signedEffect(row.change)} po potezu` : null}
      heading={<Link to={`/simulations/${simulationId}/states/${row.stateId}?tab=relations`}>{row.name}</Link>}
      subtitle={<>{facts.level}{facts.tags.map((tag) => <span key={tag.text} className={`ks-tone-${tag.tone}`}> {tag.text}.</span>)}</>} actions={actions}>
      <DossierOffers row={row} data={data} context={canAct ? context : { ...context, access: null }} answered={answered} next={next} offerHref={offerHref}>{offerButton}</DossierOffers>
      <div className="ks-pair">
        <div>
          <DossierTreaties treaties={row.treaties} names={names} access={canAct ? access : null} busy={busy} stateId={stateId} onCancelAlliance={onCancelAlliance} />
          <DossierForecast forecast={row.forecast} />
        </div>
        <div>
          <ConflictSection simulationId={simulationId} row={row} data={data} stateId={stateId} names={names} />
          <DossierEvents history={buildPairHistory(stateId, row.stateId, data.pairEvents ?? [])} names={names} />
        </div>
      </div>
    </Dossier>
  );
}

export default RelationDossier;
