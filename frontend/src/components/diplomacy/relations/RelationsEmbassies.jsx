import { embassyPath } from '../../../utils/embassyUi';
import EmbassyCard from '../../embassy/EmbassyCard';
import HostedEmbassiesCard from '../../embassy/HostedEmbassiesCard';
import { Dossier } from '../../komanda';
import { GameButton, GamePanel } from '../../ui';

function OwnEmbassies({ simulationId, stateId, relations, access, canAct, desk = false }) {
  const own = relations.filter((entry) => entry.embassy);
  const content = own.length ? (
        <ul className="rel-plain">
          {own.map((entry) => (
            <li key={entry.stateId} className="rel-embassy">
              <strong>{entry.name}</strong>
              <span className="rel-dim">nivo {entry.embassy.level} · diplomata {entry.embassy.diplomats}</span>
              {canAct ? (
                <GameButton size="small" to={embassyPath(simulationId, {
                  hostId: entry.stateId,
                  senderId: stateId,
                  hasFullPage: !access.usesSeats || access.ownsState(entry.stateId)
                })}>
                  Vodi
                </GameButton>
              ) : null}
            </li>
          ))}
        </ul>
  ) : <p className="rel-dim">Ova država nema ambasada. Otvara se iz detalja države na tabu Države.</p>;
  return desk ? content : (
    <GamePanel chamfered={false} eyebrow={`Ukupno: ${own.length}`} title="Ambasade ove države u svijetu">{content}</GamePanel>
  );
}

function RelationsEmbassies({ simulationId, stateId, record, access, canAct, onChanged, desk = false }) {
  if (desk) {
    const managingHost = canAct ? <EmbassyCard key={stateId} simulationId={simulationId} hostId={stateId} onChanged={onChanged} /> : null;
    return (
      <div className="ks-split ks-conf-work">
        <Dossier title="Ambasade ove države u svijetu" score={record.relations.filter((entry) => entry.embassy).length}>
          <div className="ks-kin-detail"><OwnEmbassies {...{ simulationId, stateId, access, canAct }} relations={record.relations} desk /></div>
        </Dossier>
        <Dossier title="Strane ambasade" subtitle={record.state.name}>
          <div className="ks-kin-detail">
            {managingHost}
            <HostedEmbassiesCard simulationId={simulationId} embassies={record.hostedEmbassies ?? []} title={access.usesSeats && canAct ? 'Strane ambasade u mojoj državi' : `Strane ambasade: ${record.state.name}`} />
          </div>
        </Dossier>
      </div>
    );
  }
  return (
    <div className="sc-stack">
      {canAct ? <EmbassyCard key={stateId} simulationId={simulationId} hostId={stateId} onChanged={onChanged} /> : null}
      <div className="diplomacy-columns">
        <OwnEmbassies simulationId={simulationId} stateId={stateId} relations={record.relations} access={access} canAct={canAct} />
        <HostedEmbassiesCard simulationId={simulationId} embassies={record.hostedEmbassies ?? []}
          title={access.usesSeats && canAct ? 'Strane ambasade u mojoj državi' : `Strane ambasade: ${record.state.name}`} />
      </div>
    </div>
  );
}

export default RelationsEmbassies;
