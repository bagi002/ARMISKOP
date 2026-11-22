// Jedinstveno ucitavanje (REQ-SW-620): romb-marker i poruka umjesto rasutih "Ucitavanje..." tekstova.
function LoadingState({ message = 'Ucitavanje...', label }) {
  return (
    <div className="ui-loading" role="status" aria-live="polite" aria-label={label || message}>
      <span className="ui-loading-mark" aria-hidden="true" />
      <p>{message}</p>
    </div>
  );
}

export default LoadingState;
