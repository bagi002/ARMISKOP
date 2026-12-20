function CityDeskHeader({ name, color, budget, badges, relation, links, actions, nameEditor }) {
  return (
    <header className="ks-city-head" style={{ '--ks-drzava': color }}>
      <div className="ks-city-identity">
        <nav className="dossier-links" aria-label="Veze">{links}</nav>
        {nameEditor ?? (
          <div className="ks-city-name">
            <span className="ks-swatch" aria-hidden="true" />
            <h1>{name}</h1>
            {badges}
          </div>
        )}
        <div className="dossier-relation">{relation}</div>
      </div>

      <div className="ks-city-head-side">
        {actions ? <div className="dossier-actions">{actions}</div> : null}
        <dl className="ks-city-budget" title={budget.hint}>
          <dt>{budget.label}</dt>
          <dd>{budget.value}</dd>
        </dl>
      </div>
    </header>
  );
}

export default CityDeskHeader;
