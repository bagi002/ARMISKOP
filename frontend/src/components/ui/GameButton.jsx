import { Link } from 'react-router-dom';
import { resolveButtonVariant } from '../../utils/uiKit';

const blockClick = (event) => event.preventDefault();

// Dugme igre: primary (puna oker povrsina), secondary, ghost, danger; sa `to` postaje link (REQ-SW-571).
// `busy` (REQ-SW-952): radnja je u toku. Dugme zadrzava fokus i ne reaguje na klik ni slanje forme; `busyLabel` mijenja natpis.
function GameButton({ variant = 'secondary', size, shortcut, to, busy = false, busyLabel, className = '', children, type = 'button', ...rest }) {
  const classes = ['ui-button', `variant-${resolveButtonVariant(variant)}`, size === 'small' ? 'size-small' : '', className]
    .filter(Boolean)
    .join(' ');
  if (busy) {
    return (
      <button type={type} className={classes} {...rest} disabled={undefined} aria-busy="true" aria-disabled="true" onClick={blockClick}>
        <span className="ui-busy-mark" aria-hidden="true" />
        {busyLabel ?? children}
        {busyLabel ? null : <span className="visually-hidden"> (u toku)</span>}
      </button>
    );
  }
  const content = (
    <>
      {children}
      {shortcut ? <kbd className="ui-shortcut">{shortcut}</kbd> : null}
    </>
  );
  if (to && !rest.disabled) return <Link to={to} className={classes} {...rest}>{content}</Link>;
  return <button type={type} className={classes} {...rest}>{content}</button>;
}

export default GameButton;
