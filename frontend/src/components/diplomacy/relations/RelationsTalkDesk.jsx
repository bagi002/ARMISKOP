import { useSearchParams } from 'react-router-dom';
import { offerTitle } from '../../../utils/relationsDeskUi';
import { buildRelationRows } from '../../../utils/relationsUi';
import { Dossier } from '../../komanda';
import { EmptyState, GameButton } from '../../ui';
import OfferList from '../OfferList';
import UnificationOfferList from '../UnificationOfferList';
import { DossierOffer } from './DossierOffers';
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
  const renderOffer = () => {
    if (current.key === 'unification') {
      return <UnificationOfferList offers={[current.offer]} access={offerAccess} busy={context.busy} onAnswer={context.onAnswerUnification} />;
    }
    return current.offer.status === 'pending'
      ? <DossierOffer offer={current.offer} row={relation} turnNumber={record.turnNumber} context={{ ...context, access: offerAccess }} isFirst />
      : <OfferList offers={[current.offer]} names={names} cityNames={context.cityNames} access={offerAccess} />;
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
        <Dossier title={current.title} subtitle={`${names.get(current.from) ?? current.from} → ${names.get(current.to) ?? current.to}`}>
          {renderOffer()}
          <GameButton size="small" onClick={() => update({ panel: 'states', with: otherId })}>Prikaži državu u registru</GameButton>
        </Dossier>
      ) : (
        <Dossier title="Pregovori">
          {wanted ? <EmptyState title="Ponuda nije dostupna" message="Izaberi drugi predmet iz registra pregovora." /> : null}
          {!wanted ? <EmptyState title="Nema otvorenih pregovora" message="Završene predmete možeš otvoriti iz reda pregovora." /> : null}
        </Dossier>
      )}
    </div>
  );
}

export default RelationsTalkDesk;
