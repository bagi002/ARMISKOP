import { Link } from 'react-router-dom';
import WarStatusBadge from './WarStatusBadge';
import { useMultiplayer } from '../context/MultiplayerContext';
import { canActForWarSide } from '../utils/multiplayerWarUi';
import { formatTerritory, formatWarDate, formatWarDuration } from '../utils/simulationWarsUi';

function WarDetailHeader({ simulationId, simulation, war, onOpenModal }) {
  const multiplayer = useMultiplayer();
  const isActive = war.status === 'active';
  const isPlayerInWar = canActForWarSide(war.sideA, multiplayer) || canActForWarSide(war.sideB, multiplayer);
  // Bitke nastaju susretom jedinica na mapi (REQ-SW-353); primirje ih privremeno zaustavlja.
  const battleHint = war.activeCeasefire
    ? `Prekid vatre "${war.activeCeasefire.name}" traje do ${formatWarDate(war.activeCeasefire.ceasefireUntilYear, war.activeCeasefire.ceasefireUntilMonth)}.`
    : 'Nastaju kada se jedinice strana nadju na mapi na rastojanju susreta.';

  return (
    <section className="panel-card war-detail-header">
      <div className="war-detail-breadcrumbs">
        <Link to={`/simulations/${simulationId}/wars`}>Ratovi i bitke</Link>
        <span aria-hidden="true">/</span>
        <span>{war.name}</span>
      </div>

      <div className="war-detail-title-row">
        <div>
          <p className="war-card-kicker">Rat #{war.id}</p>
          <h1>{war.name}</h1>
          <p className="war-detail-subtitle">
            {war.sideAName} protiv {war.sideBName}
          </p>
        </div>
        <div className="war-detail-title-actions">
          <WarStatusBadge status={war.status} reason={war.completionReasonLabel} />
          {isActive && isPlayerInWar ? (
            <>
              <Link className="button primary" to={`/simulations/${simulationId}/map`} title="Bitke nastaju kretanjem jedinica na mapi">
                Mapa i jedinice
              </Link>
              <button type="button" className="button secondary" onClick={() => onOpenModal('participants')}>
                Dodaj ucesnike
              </button>
              <button type="button" className="button secondary" onClick={() => onOpenModal('edit')}>
                Izmeni rat
              </button>
              <button type="button" className="button danger" onClick={() => onOpenModal('peace')}>
                Mirovni sporazum
              </button>
            </>
          ) : null}
        </div>
      </div>

      <dl className="war-detail-facts">
        <div>
          <dt>Pocetak</dt>
          <dd>{formatWarDate(war.startYear, war.startMonth)}</dd>
        </div>
        <div>
          <dt>Trajanje</dt>
          <dd>{formatWarDuration(war.durationMonths)}</dd>
        </div>
        <div>
          <dt>Vodi</dt>
          <dd className={`war-leader war-leader-${war.leadingSide ?? 'draw'}`}>{war.leadingSideName}</dd>
        </div>
        <div>
          <dt>Neto teritorija strane A</dt>
          <dd>{formatTerritory(war.netTerritoryForSideA)}</dd>
        </div>
        <div>
          <dt>Bitke</dt>
          <dd>
            {war.activeBattleCount} aktivnih / {war.completedBattleCount} zavrsenih
          </dd>
        </div>
        {war.status === 'completed' ? (
          <div>
            <dt>Zavrsetak</dt>
            <dd>
              {formatWarDate(war.endYear, war.endMonth)} - {war.completionReasonLabel}
            </dd>
          </div>
        ) : (
          <div>
            <dt>Nove bitke</dt>
            <dd className={war.activeCeasefire ? 'negative' : 'positive'}>{battleHint}</dd>
          </div>
        )}
      </dl>
    </section>
  );
}

export default WarDetailHeader;
