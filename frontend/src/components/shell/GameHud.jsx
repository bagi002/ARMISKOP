import { Chip, GameButton } from '../ui';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { TOUR } from '../../tutorial/tutorialTargets';
import { formatRoundedCurrency } from '../../utils/displayNumber';
import { resolveGameMode } from '../../utils/gameModeUi';
import DispatchTray from './DispatchTray';
import TurnControl from './TurnControl';

function HudStat({ label, value }) {
  return (
    <div className="gs-hud-stat">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

// Spremnost igraca u HUD-u (REQ-SW-577): cip u boji igraca, kvacica kada je spreman.
function ReadinessChips() {
  const multiplayer = useMultiplayer();
  if (!multiplayer.usesReadyTurn || multiplayer.autoSeat || !multiplayer.status?.players?.length) return null;
  return (
    <span className="gs-readiness" aria-label="Spremnost igraca">
      {multiplayer.status.players.map((entry) => (
        <Chip key={entry.id} color={entry.color ?? undefined} tone={entry.ready ? 'green' : 'neutral'} title={entry.ready ? 'Spreman' : 'Jos igra'}>
          {entry.name} {entry.ready ? '✓' : '…'}
        </Chip>
      ))}
    </span>
  );
}

// Single player (REQ-SW-580): "Moja drzava" je uvijek na dohvat iz HUD-a.
function MyStateButton({ simulationId }) {
  const multiplayer = useMultiplayer();
  const [state] = multiplayer.ownedStates ?? [];
  if (!multiplayer.autoSeat || !state) return null;
  return <GameButton size="small" to={`/simulations/${simulationId}/states/${state.id}`}>Moja drzava</GameButton>;
}

function RoleChip() {
  const multiplayer = useMultiplayer();
  if (!multiplayer.usesSeats) return <Chip tone="gold">GM</Chip>;
  if (!multiplayer.player) return <Chip>Bez igraca</Chip>;
  return <Chip color={multiplayer.player.color ?? undefined}>{multiplayer.player.name}</Chip>;
}

// Gornji HUD partije: ime i mod, potez, datum, budzet, uloga, sledeci potez i pauza (REQ-SW-572).
// Na Stabu je dugme za potez u hero-u stranice (showTurnControl = false, REQ-SW-584).
function GameHud({ summary, simulationId, onAdvanced, onPause, onToggleRail, isRailOpen, showTurnControl = true }) {
  const mode = resolveGameMode(summary?.mode);
  return (
    <header className="gs-hud" data-tour={TOUR.hud}>
      <button type="button" className="gs-hud-menu" onClick={onToggleRail} aria-expanded={isRailOpen} aria-controls="gs-rail" aria-label="Komandni meni">
        <span aria-hidden="true">☰</span>
      </button>
      <div className="gs-hud-title">
        <span className="ui-eyebrow">ARMISKOP · {mode.title}</span>
        <strong>{summary?.name ?? 'Ucitavanje...'}</strong>
      </div>
      <div className="gs-hud-stats" aria-label="Stanje partije">
        <HudStat label="Potez" value={summary ? summary.turnNumber : '—'} />
        <HudStat label="Datum" value={summary?.dateLabel ?? '—'} />
        <HudStat label={summary?.budgetLabel ?? 'Budzet'} value={summary ? formatRoundedCurrency(summary.budget) : '—'} />
      </div>
      <div className="gs-hud-actions">
        <RoleChip />
        <ReadinessChips />
        <MyStateButton simulationId={simulationId} />
        <DispatchTray simulationId={simulationId} />
        {showTurnControl ? <TurnControl simulationId={simulationId} onAdvanced={onAdvanced} /> : null}
        <GameButton variant="ghost" size="small" onClick={onPause} shortcut="Esc" aria-label="Pauza" data-tour={TOUR.pause}>Pauza</GameButton>
      </div>
    </header>
  );
}

export default GameHud;
