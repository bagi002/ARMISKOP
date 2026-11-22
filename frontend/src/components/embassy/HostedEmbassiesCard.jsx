import { Link } from 'react-router-dom';
import { EMBASSY_MAX_LEVEL, formatEffect } from '../../utils/embassyUi';
import { Chip, EmptyState, GamePanel } from '../ui';

// Strane ambasade u ovoj drzavi i njihove diplomate (REQ-SW-655).
function HostedEmbassiesCard({ simulationId, embassies = [], title = 'Strane ambasade u mojoj drzavi' }) {
  const diplomatCount = embassies.reduce((sum, embassy) => sum + embassy.diplomats.length, 0);
  return (
    <GamePanel chamfered={false} className="hosted-embassies" eyebrow={`Ambasada: ${embassies.length} · diplomata: ${diplomatCount}`} title={title}>
      {embassies.length === 0 ? (
        <EmptyState title="Nema stranih ambasada" message="Kada druga drzava izgradi ambasadu ovdje, vidjeces je sa njenim diplomatama." />
      ) : (
        <ul className="hosted-embassy-list">
          {embassies.map((embassy) => (
            <li key={embassy.id} className="hosted-embassy" style={{ '--embassy-color': embassy.stateColor ?? 'var(--ui-dim)' }}>
              <div className="hosted-embassy-head">
                <Link to={`/simulations/${simulationId}/states/${embassy.stateId}`}>{embassy.stateName}</Link>
                <Chip tone="gold">Nivo {embassy.level} / {EMBASSY_MAX_LEVEL}</Chip>
                <span className="ui-muted">
                  diplomata {embassy.diplomats.length} / {embassy.capacity} · od poteza {embassy.builtTurn} · ucinak {formatEffect(embassy.effect)} po potezu
                </span>
              </div>
              {embassy.diplomats.length ? (
                <ul className="embassy-list">
                  {embassy.diplomats.map((person) => (
                    <li key={person.engineerId}>
                      <Link to={`/simulations/${simulationId}/engineers?engineer=${person.engineerId}`}>{person.name}</Link>
                      <span className="ui-muted">
                        nv. {person.level}{person.perkLabel ? ` · ${person.perkLabel}` : ''} · od poteza {person.assignedTurn} · {formatEffect(person.effect)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : <p className="ui-muted">Ambasada trenutno nema diplomata.</p>}
            </li>
          ))}
        </ul>
      )}
    </GamePanel>
  );
}

export default HostedEmbassiesCard;
