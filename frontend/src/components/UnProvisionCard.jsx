// Zajednicki okvir jedne odredbe u predlogu rezolucije: oznaka vrste, naziv, opis i uklanjanje.
function UnProvisionCard({ tone, badge, title, hint, onRemove, children }) {
  return (
    <article className={`un-provision-card tone-${tone}`}>
      <header className="un-provision-card-head">
        <span className={`un-provision-badge tone-${tone}`}>{badge}</span>
        <strong>{title}</strong>
        <button type="button" className="un-provision-remove" onClick={onRemove} aria-label={`Ukloni: ${title}`}>
          Ukloni
        </button>
      </header>
      {hint ? <p className="un-provision-hint">{hint}</p> : null}
      {children}
    </article>
  );
}

export default UnProvisionCard;
