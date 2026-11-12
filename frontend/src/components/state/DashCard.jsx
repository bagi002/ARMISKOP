// Kartica kontrolne table: naslov, kratak opis desno i opciona akcija u zaglavlju.
function DashCard({ title, meta, action, className = '', children }) {
  return (
    <section className={`dash-card ${className}`}>
      <header className="dash-card-head">
        <h2>{title}</h2>
        {meta ? <span className="dash-card-meta">{meta}</span> : null}
        {action ? <div className="dash-card-action">{action}</div> : null}
      </header>
      {children}
    </section>
  );
}

export default DashCard;
