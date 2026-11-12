import { Link } from 'react-router-dom';

// crumbs: [{ label, to? }]; nivo bez linka je naziv grupe ili tekuca stranica (poslednji).
function Breadcrumbs({ crumbs }) {
  return (
    <nav className="page-breadcrumbs" aria-label="Putanja">
      <ol>
        {crumbs.map((crumb, index) => {
          const isLast = index === crumbs.length - 1;
          return (
            <li key={`${crumb.label}-${index}`}>
              {crumb.to && !isLast
                ? <Link to={crumb.to}>{crumb.label}</Link>
                : <span aria-current={isLast ? 'page' : undefined}>{crumb.label}</span>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export default Breadcrumbs;
