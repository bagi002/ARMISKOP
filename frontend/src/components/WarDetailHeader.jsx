import { Link } from 'react-router-dom';
import WarStatusBadge from './WarStatusBadge';
import {
  formatTerritory,
  formatWarDate,
  formatWarDateAfterMonths,
  formatWarDuration
} from '../utils/simulationWarsUi';

function WarDetailHeader({ simulationId, simulation, war, onOpenModal }) {
  const isActive = war.status === 'active';
  const canCreateBattle = war.cooldown.canCreateBattle && !war.activeCeasefire;
  const cooldownEndDate = formatWarDateAfterMonths(
    simulation.currentYear,
    simulation.currentMonth,
    Number(war.cooldown.turnsRemaining) * 3
  );
  const cooldownHint = war.activeCeasefire
    ? `Prekid vatre "${war.activeCeasefire.name}" traje do ${formatWarDate(war.activeCeasefire.ceasefireUntilYear, war.activeCeasefire.ceasefireUntilMonth)}.`
    : war.cooldown.canCreateBattle
      ? 'Nova bitka je sada dozvoljena.'
      : `Hladjenje: nova bitka je dozvoljena od ${cooldownEndDate}`;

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
          {isActive ? (
            <>
              <button type="button" className="button primary" onClick={() => onOpenModal('battle')} disabled={!canCreateBattle}>
                Pokreni bitku
              </button>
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
            <dt>Nova bitka</dt>
            <dd className={canCreateBattle ? 'positive' : 'negative'}>{cooldownHint}</dd>
          </div>
        )}
      </dl>
    </section>
  );
}

export default WarDetailHeader;
