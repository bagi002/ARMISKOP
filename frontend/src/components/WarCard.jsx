import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { withReturnPath } from '../utils/cityReturnPath';
import WarParticipantChips from './WarParticipantChips';
import { WAR_SIDE_ROLES, formatPoints, formatTerritory, formatWarDate, formatWarDuration } from '../utils/simulationWarsUi';
import { resolveWarSideColor } from '../utils/warRoomUi';
import { describeWarPeace } from '../utils/warHubUi';
import { carryMapReturn, describeWarStatus } from '../utils/warScreenUi';
import { Chip, GameButton } from './ui';

// Strana rata u boji svoje vodeće države (REQ-SW-590); boja je politička vrijednost iz scenarija.
function WarCardSide({ side, sideKey, isLeading }) {
  return (
    <section className={`war-card-side side-${sideKey.toLowerCase()} ${isLeading ? 'leading' : ''}`}
      style={{ '--side-color': resolveWarSideColor(side.participants, sideKey) }}>
      <div className="war-card-side-heading">
        <span className="war-side-tag">{WAR_SIDE_ROLES[sideKey]}{isLeading ? ' · vodi' : ''}</span>
        <strong>{side.name}</strong>
      </div>
      <WarParticipantChips participants={side.participants} />
    </section>
  );
}

// Pregovori o miru (REQ-SW-610): oznaka na kartici i da li čekaju moj odgovor (vodi pravo na tab Pregovori).
function WarPeaceChips({ war, playerId }) {
  const peace = describeWarPeace(war, playerId);
  if (!peace) return null;
  return (
    <span className="war-card-peace">
      <Chip tone="green">{peace.label}</Chip>
      {peace.awaitingMe ? <Chip tone="gold">Čeka tvoj odgovor</Chip> : null}
    </span>
  );
}

// Kartica rata u spisku (REQ-SW-590, REQ-SW-958): ime, status kao tekst uz boju, oznake pregovora, činjenice
// u jednom redu i strane sa učesnicima. Kada ponuda čeka moj odgovor, glavna radnja otvara tab Pregovori.
function WarCard({ war, simulationId, playerId = null }) {
  const [searchParams] = useSearchParams();
  const { pathname, search } = useLocation();
  const status = describeWarStatus(war);
  const peace = describeWarPeace(war, playerId);
  const registry = `/simulations/${simulationId}/wars`;
  const detail = `${registry}/${war.id}`;
  const linkToWar = (href) => search && pathname.replace(/\/$/, '') === registry
    ? withReturnPath(href, registry + search)
    : carryMapReturn(href, searchParams);
  const href = linkToWar(detail);
  const answerHref = linkToWar(`${detail}?tab=negotiations`);

  return (
    <article className={`war-card status-${war.status}`}>
      <header className="war-card-header">
        <div className="war-card-identity">
          <p className="war-card-kicker">Rat #{war.id}</p>
          <h3><Link to={href}>{war.name}</Link></h3>
        </div>
        <div className="war-card-header-actions">
          {war.isMine ? <Chip tone="gold">Moj rat</Chip> : null}
          <WarPeaceChips war={war} playerId={playerId} />
          <Chip tone={status.tone} className="war-status-badge" title={status.hint ?? undefined}>{status.label}</Chip>
          {peace?.awaitingMe
            ? <GameButton size="small" variant="primary" to={answerHref}>Odgovori na ponudu</GameButton>
            : <GameButton size="small" to={href}>Otvori rat</GameButton>}
        </div>
      </header>

      <dl className="war-card-meta">
        <div><dt>Početak</dt><dd>{formatWarDate(war.startYear, war.startMonth)}</dd></div>
        <div><dt>Trajanje</dt><dd>{formatWarDuration(war.durationMonths)}</dd></div>
        <div><dt>Bitke</dt><dd>{war.activeBattleCount} u toku · {war.completedBattleCount} završenih</dd></div>
        <div><dt>Gubici</dt><dd>{war.totalLostQuantity} kom. · {formatPoints(war.totalLostPoints)} poena</dd></div>
        <div><dt>Vodi</dt><dd className={`war-leader war-leader-${war.leadingSide ?? 'draw'}`}>{war.leadingSideName}</dd></div>
        <div><dt>Teritorija: {war.sideAName}</dt><dd>{formatTerritory(war.netTerritoryForSideA)}</dd></div>
      </dl>

      <div className="war-card-sides">
        <WarCardSide side={war.sideA} sideKey="A" isLeading={war.leadingSide === 'A'} />
        <div className="war-versus" aria-hidden="true">VS</div>
        <WarCardSide side={war.sideB} sideKey="B" isLeading={war.leadingSide === 'B'} />
      </div>

      {war.status === 'completed' && war.completionReasonLabel ? (
        <p className="war-card-footnote">Završeno: {war.completionReasonLabel}</p>
      ) : null}
    </article>
  );
}

export default WarCard;
