import useLoadingDelay from '../../hooks/useLoadingDelay';

// Poruka ulaza u partiju i mape; vidi se tek ako čekanje potraje (REQ-SW-1420). Izlaz (`children`) je odmah dostupan.
function EntryLoadingStatus({ message, children }) {
  const style = useLoadingDelay();
  return (
    <section className={`ks-plate ks-entry-loading${children ? '' : ' ui-loading-late'}`} style={style}>
      <div role="status">
        <p>{message}</p>
        <span className="ks-entry-loading-track" aria-hidden="true" />
      </div>
      {children}
    </section>
  );
}

export default EntryLoadingStatus;
