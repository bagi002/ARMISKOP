import GameButton from './GameButton';
import Tooltip from './Tooltip';

// Zakljucana radnja (REQ-SW-573): GM alat ili tudja drzava ne nestaje tiho, nego ostaje vidljiva
// sa katancem i objasnjenjem. aria-disabled (ne disabled) da tooltip radi i na fokus.
const LOCK_REASONS = Object.freeze({
  gm: 'Samo GM',
  foreign: 'Tudja drzava'
});

function LockedAction({ reason = 'gm', hint, size = 'small', children }) {
  const label = LOCK_REASONS[reason] ?? reason;
  return (
    <Tooltip content={hint ? `${label}: ${hint}` : label}>
      <GameButton variant="ghost" size={size} className="ui-locked-action" aria-disabled="true" onClick={(event) => event.preventDefault()}>
        <span className="ui-lock-icon" aria-hidden="true">
          <svg viewBox="0 0 16 16" width="12" height="12"><path d="M4 7V5a4 4 0 0 1 8 0v2h1v8H3V7zm2 0h4V5a2 2 0 0 0-4 0z" fill="currentColor" /></svg>
        </span>
        {children}
        <span className="visually-hidden"> (zakljucano: {label})</span>
      </GameButton>
    </Tooltip>
  );
}

export { LOCK_REASONS };
export default LockedAction;
