import { Link } from 'react-router-dom';
import WarParticipantChips from './WarParticipantChips';
import WarStatusBadge from './WarStatusBadge';
import { formatPoints, formatTerritory, formatWarDate, formatWarDuration } from '../utils/simulationWarsUi';
import { resolveWarSideColor } from '../utils/warRoomUi';
import { describeWarPeace } from '../utils/warHubUi';
import { Chip, GameButton } from './ui';

// Strana rata u boji svoje vodece drzave (REQ-SW-590).
function WarCardSide({ side, sideKey, isLeading }) {
  return (
    <section className={`war-card-side side-${sideKey.toLowerCase()} ${isLeading ? 'leading' : ''}`}
      style={{ '--side-color': resolveWarSideColor(side.participants, sideKey) }}>
      <div className="war-card-side-heading">
        <span className="war-side-tag">Strana {sideKey}</span>
        <strong>{side.name}</strong>
      </div>
      <WarParticipantChips participants={side.participants} />
    </section>
  );
}

// Pregovori o miru (REQ-SW-610): oznaka na kartici i da li cekaju moj odgovor (link na tab Pregovori).
function WarPeaceChips({ war, playerId }) {
  const peace = describeWarPeace(war, playerId);
  if (!peace) return null;
  return (
    <span className="war-card-peace">
      <Chip tone="green">{peace.label}</Chip>
      {peace.awaitingMe ? <Chip tone="gold">Ceka tvoj odgovor</Chip> : null}
    </span>
  );
}

function WarCard({ war, simulationId, playerId = null }) {
  return (
    <article className={`war-card status-${war.status}`}>
      <header className="war-card-header">
        <div className="war-card-identity">
          <p className="war-card-kicker">Rat #{war.id}</p>
          <h3>
            <Link to={`/simulations/${simulationId}/wars/${war.id}`}>{war.name}</Link>
          </h3>
        </div>
        <div className="war-card-header-actions">
          {war.isMine ? <Chip tone="gold">Moj rat</Chip> : null}
          <WarPeaceChips war={war} playerId={playerId} />
          <WarStatusBadge status={war.status} reason={war.completionReasonLabel} />
          <GameButton size="small" to={`/simulations/${simulationId}/wars/${war.id}`}>Otvori ratnu sobu</GameButton>
        </div>
      </header>

      <dl className="war-card-meta">
        <div>
          <dt>Pocetak</dt>
          <dd>{formatWarDate(war.startYear, war.startMonth)}</dd>
        </div>
        <div>
          <dt>Trajanje</dt>
          <dd>{formatWarDuration(war.durationMonths)}</dd>
        </div>
        <div>
          <dt>Bitke</dt>
          <dd>
            {war.activeBattleCount} aktivnih / {war.completedBattleCount} zavrsenih
          </dd>
        </div>
        <div>
          <dt>Gubici</dt>
          <dd>
            {war.totalLostQuantity} kom. ({formatPoints(war.totalLostPoints)} poena)
          </dd>
        </div>
        <div>
          <dt>Vodi</dt>
          <dd className={`war-leader war-leader-${war.leadingSide ?? 'draw'}`}>{war.leadingSideName}</dd>
        </div>
        <div>
          <dt>Neto teritorija (A)</dt>
          <dd>{formatTerritory(war.netTerritoryForSideA)}</dd>
        </div>
      </dl>

      <div className="war-card-sides">
        <WarCardSide side={war.sideA} sideKey="A" isLeading={war.leadingSide === 'A'} />
        <div className="war-versus" aria-hidden="true">
          VS
        </div>
        <WarCardSide side={war.sideB} sideKey="B" isLeading={war.leadingSide === 'B'} />
      </div>

      {war.status === 'completed' && war.completionReasonLabel ? (
        <p className="war-card-footnote">Zavrseno: {war.completionReasonLabel}</p>
      ) : null}
    </article>
  );
}

export default WarCard;
