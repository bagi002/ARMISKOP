import { useSearchParams } from 'react-router-dom';
import { dossierReturnLabel, ministryReturnPath } from '../../../utils/diplomacyNavigationUi';
import { offerTitle } from '../../../utils/relationsDeskUi';
import { buildRelationRows } from '../../../utils/relationsUi';
import { Dossier, ReadOnlyNote } from '../../komanda';
import { EmptyState, GameButton } from '../../ui';
import DossierClosedOffer from './DossierClosedOffer';
import { DossierOffer } from './DossierOffers';
import DossierUnification from './DossierUnification';
import RelationsAttention from './RelationsAttention';
import RelationsBrief from './RelationsBrief';

function offerRows(offers, unifications) {
  return [
    ...offers.map((offer) => ({ key: 'offer', offer, title: offerTitle(offer), from: offer.fromStateId, to: offer.toStateId })),
    ...unifications.map((offer) => ({ key: 'unification', offer, title: 'Ujedinjenje', from: offer.hostStateId, to: offer.absorbedStateId }))
  ].sort((a, b) => (a.offer.deadlineTurn ?? Infinity) - (b.offer.deadlineTurn ?? Infinity));
}

function TalkGroup({ title, rows, current, names, onSelect }) {
  return (
    <section>
      <h3>{title} <span>{rows.length}</span></h3>
      {rows.length ? (
        <ul className="ks-talk-rows">
          {rows.map((row) => (
            <li key={`${row.key}-${row.offer.id}`}>
              <button type="button" aria-current={row === current ? 'true' : undefined} onClick={() => onSelect(row)}>
                <strong>{row.title}</strong>
                <span>{names.get(row.from) ?? row.from} → {names.get(row.to) ?? row.to}</span>
                {row.offer.status === 'pending' && row.offer.deadlineTurn != null ? <small>Rok: potez {row.offer.deadlineTurn}</small> : null}
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="ks-tone-quiet">Nema predmeta.</p>}
    </section>
  );
}

function RelationsTalkDesk({ simulationId, stateId, view, canAct }) {
  const [params] = useSearchParams();
  const { record, update, names, attention, context } = view;
  const incoming = offerRows(attention.incoming, attention.incomingUnifications);
  const outgoing = offerRows(attention.outgoing, attention.outgoingUnifications);
  const closed = offerRows((record.offers ?? []).filter((offer) => offer.status !== 'pending'), (record.unifications ?? []).filter((offer) => offer.status !== 'pending'));
  const wanted = params.get('offer') ?? params.get('unification');
  const wantedKey = params.has('offer') ? 'offer' : 'unification';
  const current = wanted
    ? [...incoming, ...outgoing, ...closed].find((row) => row.key === wantedKey && String(row.offer.id) === wanted)
    : incoming[0] ?? outgoing[0] ?? null;
  const select = (row) => update({ offer: row.key === 'offer' ? row.offer.id : null, unification: row.key === 'unification' ? row.offer.id : null });
  const otherId = current?.from === stateId ? current?.to : current?.from;
  const relation = current && (buildRelationRows(stateId, record).find((row) => row.stateId === otherId) ?? { change: 0, treaties: [] });
  const tasks = { ...attention, incoming: [], outgoing: [], incomingUnifications: [], outgoingUnifications: [],
    total: attention.decisions.length + attention.negotiations.length + attention.proposals };
  const groups = [
    [canAct ? 'Čeka tvoj odgovor' : 'Primljeno', incoming],
    [canAct ? 'Čeka drugu stranu' : 'Ponude na čekanju', outgoing],
    ['Završeno', closed]
  ];
  const offerAccess = canAct ? context.access : null;
  const returnTo = ministryReturnPath(params, simulationId);
  const returnLabel = dossierReturnLabel(returnTo);
  const unavailable = Boolean(wanted) && !current;
  const renderOffer = () => {
    if (current.offer.status !== 'pending') {
      return <DossierClosedOffer offer={current.offer} names={names} cityNames={context.cityNames} />;
    }
    if (current.key === 'unification') {
      return <DossierUnification offer={current.offer} access={offerAccess} busy={context.busy} onAnswer={context.onAnswerUnification} />;
    }
    return <DossierOffer offer={current.offer} row={relation} turnNumber={record.turnNumber} context={{ ...context, access: offerAccess }} isFirst />;
  };

  return (
    <div className="ks-split">
      <section className="ks-plate ks-talk-list" aria-label="Red pregovora">
        <h2>Red pregovora</h2>
        <div className="ks-scroll">
          {groups.map(([title, rows]) => <TalkGroup key={title} {...{ title, rows, current, names }} onSelect={select} />)}
          <details className="ks-kin-detail">
            <summary>Gdje stojimo</summary>
            <RelationsBrief simulationId={simulationId} stateId={stateId} record={record} names={names}
              onSelectState={(id) => update({ panel: 'states', with: id })}
              onOpenConfederation={() => update({ panel: 'confederation' })} />
          </details>
          {tasks.total ? <RelationsAttention simulationId={simulationId} attention={tasks} isOwn={canAct} context={context} /> : null}
        </div>
      </section>
      {current ? (
        <Dossier title={current.title} subtitle={`${names.get(current.from) ?? current.from} → ${names.get(current.to) ?? current.to}`}
          actions={(
            <div className="ks-actions">
              {returnTo ? <GameButton size="small" to={returnTo}>{returnLabel}</GameButton> : null}
              <GameButton size="small" onClick={() => update({ panel: 'states', with: otherId, offer: null, unification: null })}>Prikaži državu u registru</GameButton>
            </div>
          )}>
          {renderOffer()}
          {canAct ? null : <ReadOnlyNote>Ponude šalje samo vlasnik ove države.</ReadOnlyNote>}
        </Dossier>
      ) : (
        <Dossier title="Pregovori" actions={returnTo ? <GameButton size="small" to={returnTo}>{returnLabel}</GameButton> : null}>
          {unavailable ? <EmptyState title="Ponuda nije dostupna" message="Predmet nije nađen ili više nije dostupan u ovoj državi. Vrati se na prethodni prikaz ili izaberi drugi predmet." /> : null}
          {!wanted ? (
            <EmptyState title="Nema otvorenih pregovora" message={canAct ? 'Pregovor počinje ponudom iz dosijea države. Završeni predmeti su u redu pregovora.' : 'Završene predmete možeš otvoriti iz reda pregovora.'}
              action={canAct ? <GameButton onClick={() => update({ panel: null, section: 'treaties' })}>Izaberi državu za ponudu</GameButton> : null} />
          ) : null}
        </Dossier>
      )}
    </div>
  );
}

export default RelationsTalkDesk;
