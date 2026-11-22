import { Link } from 'react-router-dom';

// U partiji sa igracima tudji entitet ostaje vidljiv kao tekst, bez linka ka stranici.
function OwnedLink({ owned, to, className, onClick, children, title }) {
  if (owned) {
    return <Link to={to} className={className} onClick={onClick} title={title}>{children}</Link>;
  }
  return <span className={`${className ?? ''} owned-link-locked`} title={title ?? 'Tudja drzava'}>{children}</span>;
}

export default OwnedLink;
