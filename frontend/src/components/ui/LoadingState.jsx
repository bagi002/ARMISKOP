import useLoadingDelay from '../../hooks/useLoadingDelay';

// Jedinstveno ucitavanje (REQ-SW-620): znak rada i poruka umjesto rasutih "Ucitavanje..." tekstova.
// Okvir odmah zauzima svoje mjesto, a vidi se tek ako čekanje potraje (REQ-SW-1420).
function LoadingState({ message = 'Učitavanje...', label }) {
  const style = useLoadingDelay();
  return (
    <div className="ui-loading ui-loading-late" style={style} role="status" aria-live="polite" aria-label={label || message}>
      <span className="ui-busy-mark" aria-hidden="true" />
      <p>{message}</p>
    </div>
  );
}

export default LoadingState;
