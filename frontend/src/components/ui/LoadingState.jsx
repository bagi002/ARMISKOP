// Jedinstveno ucitavanje (REQ-SW-620): znak rada i poruka umjesto rasutih "Ucitavanje..." tekstova.
function LoadingState({ message = 'Učitavanje...', label }) {
  return (
    <div className="ui-loading" role="status" aria-live="polite" aria-label={label || message}>
      <span className="ui-busy-mark" aria-hidden="true" />
      <p>{message}</p>
    </div>
  );
}

export default LoadingState;
