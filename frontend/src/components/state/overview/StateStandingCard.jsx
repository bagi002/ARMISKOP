import { Link } from 'react-router-dom';
import { formatRelation } from '../../../utils/diplomacyUi';
import { relationPercent } from '../../../utils/stateStandingUi';
import { Chip, GamePanel, LoadingState } from '../../ui';

function RelationRow({ label, entry }) {
  if (!entry) return null;
  return (
    <div className="so-relation">
      <span className="so-relation-label">{label}</span>
      <span className="so-relation-name"><i style={{ background: entry.color ?? undefined }} aria-hidden="true" />{entry.name}</span>
      <span className="so-relation-track" aria-hidden="true"><span style={{ left: `${relationPercent(entry.value)}%` }} /></span>
      <strong>{formatRelation(entry.value)}</strong>
    </div>
  );
}

// "Ratovi i odnosi" (REQ-SW-622): aktivni ratovi mojih drzava (protivnik, ko vodi, front, pregovor), najbolji i
// najgori odnos i broj saveza; linkovi vode na rat, odnosno na sekciju Odnosi.
function StateStandingCard({ standing, isLoading, onOpenSection }) {
  return (
    <GamePanel className="so-standing" eyebrow={standing ? `${standing.alliances} saveza · ${standing.activeTreaties} sporazuma` : 'Diplomatija'} title="Ratovi i odnosi" chamfered={false}>
      {isLoading ? <LoadingState message="Ucitavanje ratova i odnosa..." /> : null}
      {standing ? (
        <>
          {standing.wars.length === 0 ? <p className="so-note">Drzava nije u ratu.</p> : (
            <ul className="so-wars">
              {standing.wars.map((war) => (
                <li key={war.id}>
                  <Link to={war.to} className="so-war">
                    <span className="so-war-name">⚔ {war.name}<small>protiv {war.enemy}</small></span>
                    <Chip tone={war.leader.tone}>{war.leader.label}</Chip>
                    <span className="so-war-front">{war.front}</span>
                    <span className="so-war-meta">{war.battles} bitaka{war.isNegotiating ? ' · pregovor u toku' : ''}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {standing.hiddenWarCount ? <p className="so-note">+ jos {standing.hiddenWarCount} ratova</p> : null}
          <RelationRow label="Najbolji odnos" entry={standing.best} />
          <RelationRow label="Najgori odnos" entry={standing.worst} />
          <button type="button" className="so-link" onClick={() => onOpenSection('relations')}>Svi odnosi ›</button>
        </>
      ) : null}
      {!isLoading && !standing ? <p className="so-note">Ratovi i odnosi trenutno nisu dostupni.</p> : null}
    </GamePanel>
  );
}

export default StateStandingCard;
