import { GameButton } from '../ui';
import { TOUR } from '../../tutorial/tutorialTargets';
import { formatRoundedCurrency } from '../../utils/displayNumber';
import { resolveGameMode } from '../../utils/gameModeUi';
import DispatchTray from './DispatchTray';
import HudStateSlot from './HudStateSlot';
import TurnControl from './TurnControl';

const CONNECTION_LOST = 'Veza je prekinuta';

function HudStat({ label, value }) {
  return (
    <div className="gs-hud-stat">
      <span className="gs-slot-label">{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

// Gornji HUD partije (REQ-SW-572, REQ-SW-953): partija, drzava, datum i potez, budzet, depese, pauza i krajnje desno
// kontrola poteza. Raspored je isti na svim ekranima i u svim modovima. Prekid veze mijenja samo natpis iznad imena
// partije, pa se ništa ne pomjera i ne prekriva (REQ-SW-1209).
function GameHud({ summary, loadFailed = false, connectionError = '', stateSlot, simulationId, onAdvanced, onPause, onToggleRail, isRailOpen }) {
  const name = summary?.name ?? (loadFailed ? 'Partija nije učitana' : 'Učitavanje…');
  return (
    <header className="gs-hud" data-tour={TOUR.hud}>
      <button type="button" className="gs-hud-menu" onClick={onToggleRail} aria-expanded={isRailOpen} aria-controls="gs-rail" aria-label="Komandni meni">
        <svg viewBox="0 0 18 14" width="18" height="14" aria-hidden="true"><path d="M1 1h16M1 7h16M1 13h16" /></svg>
      </button>
      <div className="gs-hud-title">
        {connectionError ? <span className="gs-slot-label is-offline" title={connectionError}>{CONNECTION_LOST}</span>
          : <span className="gs-slot-label">ARMISKOP{summary ? ` · ${resolveGameMode(summary.mode).title}` : ''}</span>}
        <span className="visually-hidden" role="status">{connectionError ? `${CONNECTION_LOST}. ${connectionError}` : ''}</span>
        <strong title={name}>{name}</strong>
      </div>
      <HudStateSlot slot={stateSlot} />
      <div className="gs-hud-stats" role="group" aria-label="Stanje partije">
        <HudStat label={summary ? `Potez ${summary.turnNumber}` : 'Potez'} value={summary?.dateLabel ?? '—'} />
        <HudStat label={summary?.budgetLabel ?? 'Budžet'} value={Number.isFinite(summary?.budget) ? formatRoundedCurrency(summary.budget) : '—'} />
      </div>
      <div className="gs-hud-actions">
        <DispatchTray simulationId={simulationId} />
        <GameButton size="small" onClick={onPause} shortcut="Esc" data-tour={TOUR.pause}>Pauza</GameButton>
        <TurnControl simulationId={simulationId} onAdvanced={onAdvanced} />
      </div>
    </header>
  );
}

export default GameHud;
