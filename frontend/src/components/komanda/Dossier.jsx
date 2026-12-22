import { useId } from 'react';
import { EmptyState, ErrorState, LoadingState } from '../ui';

// Dio dosijea sa naslovom.
function DossierSection({ title, children }) {
  return <section><h3>{title}</h3>{children}</section>;
}

function DossierState({ isLoading, error, onRetry, empty }) {
  if (error) return <ErrorState title="Dosije nije učitan" message={error} onRetry={onRetry} isRetrying={isLoading} />;
  if (isLoading) return <LoadingState message="Učitavanje dosijea…" />;
  return <EmptyState title="Ništa nije izabrano" message="Izaberi red u registru." {...empty} />;
}

// Dosije izabranog predmeta (REQ-SW-1284): zaglavlje u boji države, sadržaj sa svojim skrolom i radnje koje ostaju
// vidljive na dnu. `nav` su kartice odjeljaka između zaglavlja i sadržaja. Bez `title` prikazuje učitavanje, grešku ili poziv da se nešto izabere.
function Dossier({ title, heading = title, label = title, subtitle, score, scoreNote, color, nav, actions, children, isLoading = false, error, onRetry, empty }) {
  const titleId = useId();
  if (!title) return <aside className="ks-plate ks-dossier" aria-label="Dosije"><DossierState {...{ isLoading, error, onRetry, empty }} /></aside>;
  return (
    <aside className={`ks-plate ks-dossier${nav ? ' has-nav' : ''}`} aria-label={label} style={color ? { '--ks-drzava': color } : undefined}>
      <header className="ks-dossier-head">
        <div>
          <h2 id={titleId}>{heading}</h2>
          {subtitle ? <p>{subtitle}</p> : null}
        </div>
        {score !== undefined && score !== null ? <span className="ks-dossier-score">{score}{scoreNote ? <small>{scoreNote}</small> : null}</span> : null}
      </header>
      {nav ? <div className="ks-dossier-nav">{nav}</div> : null}
      <div className="ks-dossier-body" tabIndex={0} role="region" aria-labelledby={titleId}>{children}</div>
      {actions ? <footer className="ks-dossier-foot">{actions}</footer> : null}
    </aside>
  );
}

export { DossierSection };
export default Dossier;
