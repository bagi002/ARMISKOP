function EntryLoadingStatus({ message, children }) {
  return (
    <section className="ks-plate ks-entry-loading">
      <div role="status">
        <p>{message}</p>
        <span className="ks-entry-loading-track" aria-hidden="true" />
      </div>
      {children}
    </section>
  );
}

export default EntryLoadingStatus;
