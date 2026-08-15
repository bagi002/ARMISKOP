function WarModalShell({ kicker, title, titleId, isBusy, onClose, className = '', children, headerAside = null }) {
  return (
    <div className="modal-overlay" role="presentation" onClick={onClose}>
      <section
        className={`panel-card modal-card ${className}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            {kicker ? <p className="war-modal-kicker">{kicker}</p> : null}
            <h2 id={titleId}>{title}</h2>
          </div>
          <div className="war-modal-header-aside">
            {headerAside}
            <button type="button" className="button ghost" onClick={onClose} disabled={isBusy}>
              Zatvori
            </button>
          </div>
        </div>
        {children}
      </section>
    </div>
  );
}

export default WarModalShell;
