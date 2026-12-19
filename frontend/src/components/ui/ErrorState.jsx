import AlertMark from './AlertMark';
import GameButton from './GameButton';

// Jedinstvena greska ucitavanja / akcije (REQ-SW-620, REQ-SW-952): `onRetry` daje dugme "Pokušaj ponovo",
// `isRetrying` ga drzi zauzetim, a `compact` je red iznad podataka koji ostaju vidljivi. `action` je druga radnja.
function ErrorState({ title = 'Greška', message, action, onRetry, retryLabel = 'Pokušaj ponovo', isRetrying = false, compact = false }) {
  return (
    <div className={`ui-error${compact ? ' is-compact' : ''}`} role="alert">
      <AlertMark />
      <h3>{title}</h3>
      {message ? <p>{message}</p> : null}
      {onRetry ? <GameButton size={compact ? 'small' : undefined} busy={isRetrying} onClick={() => onRetry()}>{retryLabel}</GameButton> : null}
      {action ?? null}
    </div>
  );
}

export default ErrorState;
