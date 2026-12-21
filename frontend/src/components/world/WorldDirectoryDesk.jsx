import { useEffect, useRef } from 'react';
import { restoreRegistryRow } from '../../utils/restoreRegistryRow';
import { Chip, GameButton } from '../ui';

function WorldDirectoryPreview({ title, subtitle, access, facts = [], children }) {
  if (!title) return <p className="ks-tone-quiet">Izaberi zapis iz registra.</p>;
  return (
    <>
      <header className="ks-world-preview-head">
        <h2>{title}</h2>
        {subtitle ? <p>{subtitle}</p> : null}
        {access ? <Chip tone={access.tone ?? 'neutral'}>{access.label}</Chip> : null}
      </header>
      {children}
      {facts.length ? (
        <dl className="ks-world-preview-facts">
          {facts.map(({ label, value }) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>
      ) : null}
    </>
  );
}

function WorldDirectoryDesk({ title, scope, actions, toolbar, list, detail, restoreKey, footer, tour, className = '' }) {
  const scroller = useRef(null);
  useEffect(() => {
    if (!restoreKey) return;
    const row = scroller.current?.querySelector(`[data-world-entry="${Number(restoreKey)}"]`);
    restoreRegistryRow(row);
  }, [restoreKey]);
  return (
    <div className={`ks-world-directory${className ? ` ${className}` : ''}`} data-tour={tour}>
      <header className="ks-plate ks-world-directory-head">
        <div>
          <h1>{title}</h1>
          {scope ? <p>{scope}</p> : null}
        </div>
        {actions ? <div className="ks-world-directory-actions">{actions}</div> : null}
      </header>
      <div className="ks-world-directory-work">
        <section className="ks-plate ks-world-directory-register" aria-label={`Registar · ${title}`}>
          {toolbar}
          <div ref={scroller} className="ks-world-directory-list">{list}</div>
          {footer}
        </section>
        <aside className="ks-plate ks-scroll ks-world-directory-preview" aria-label="Izabrani zapis">
          {detail ?? <WorldDirectoryPreview />}
        </aside>
      </div>
    </div>
  );
}

function ResetWorldFilters({ onClick }) {
  return <GameButton size="small" onClick={onClick}>Poništi filtere</GameButton>;
}

export { ResetWorldFilters, WorldDirectoryDesk, WorldDirectoryPreview };
