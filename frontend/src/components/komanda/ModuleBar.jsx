function BarFact({ label, value, tone }) {
  return (
    <div className={tone ? `ks-tone-${tone}` : undefined}>
      <dt>{label}</dt>
      <dd title={typeof value === 'string' ? value : undefined}>{value}</dd>
    </div>
  );
}

// Traka modula (REQ-SW-1348): naslov, kartice, sažetak i radnje u jednom redu odmah ispod gornje trake. Zamjenjuje
// ploču sa naslovom i zaseban red kartica, pa radni sadržaj na svakom ekranu počinje na istoj visini.
function ModuleBar({ title, heading: Heading = 'h1', hideTitle = false, note, tabs, facts = [], factsLabel, className = '', children }) {
  return (
    <header className={`ks-bar ${className}`.trim()}>
      {title || note ? (
        <div className={hideTitle && !note ? 'visually-hidden' : 'ks-bar-title'}>
          {title ? <Heading className={hideTitle ? 'visually-hidden' : undefined}>{title}</Heading> : null}
          {note ? <p title={typeof note === 'string' ? note : undefined}>{note}</p> : null}
        </div>
      ) : null}
      {tabs ? <div className="ks-bar-tabs">{tabs}</div> : null}
      {facts.length ? (
        <dl className="ks-bar-facts" aria-label={factsLabel}>
          {facts.map(({ key, label, value, tone }) => <BarFact key={key ?? label} label={label} value={value} tone={tone} />)}
        </dl>
      ) : null}
      {children ? <div className="ks-bar-actions">{children}</div> : null}
    </header>
  );
}

export default ModuleBar;
