import { Link } from 'react-router-dom';

function CrumbTrail({ crumbs }) {
  return (
    <nav className="ui-eyebrow page-hero-crumbs" aria-label="Putanja">
      {crumbs.map((crumb, index) => {
        const isLast = index === crumbs.length - 1;
        return (
          <span key={`${crumb.label}-${index}`}>
            {index > 0 ? <span aria-hidden="true"> › </span> : null}
            {crumb.to && !isLast ? <Link to={crumb.to}>{crumb.label}</Link> : <span aria-current={isLast ? 'page' : undefined}>{crumb.label}</span>}
          </span>
        );
      })}
    </nav>
  );
}

// Naslov ekrana u stilu dizajn sistema igre (REQ-SW-572): putanja kao nadnaslov, naslov u fontu naslova,
// opis i akcije desno. Isti API kao ranije, pa svi ekrani dobijaju novi izgled bez izmjena.
function PageHero({ title, description, actions, titleAction, crumbs }) {
  return (
    <header className="ui-section-header page-hero">
      <div>
        {crumbs ? <CrumbTrail crumbs={crumbs} /> : null}
        <h1 className="ui-title">{title}</h1>
        {description ? <p>{description}</p> : null}
      </div>
      {titleAction || actions ? (
        <div className="ui-section-actions">
          {titleAction}
          {actions}
        </div>
      ) : null}
    </header>
  );
}

export default PageHero;
