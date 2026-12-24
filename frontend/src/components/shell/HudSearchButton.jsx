import { GameButton } from '../ui';

// Lupa u gornjoj traci (REQ-SW-1440), za igrače koji ne koriste Ctrl+K.
function HudSearchButton({ onClick }) {
  return onClick ? (
    <GameButton size="small" className="gs-search-button" onClick={onClick} title="Pretraga partije (Ctrl+K)" aria-label="Pretraga partije" aria-keyshortcuts="Control+K Meta+K">
      <svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true"><path d="M12 12l5 5M7.5 13a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11z" fill="none" stroke="currentColor" strokeWidth="2" /></svg>
    </GameButton>
  ) : null;
}

export default HudSearchButton;
