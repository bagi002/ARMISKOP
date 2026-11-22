import { Link } from 'react-router-dom';
import { resolveButtonVariant } from '../../utils/uiKit';

// Dugme igre: primary (zlatno), secondary, ghost, danger; sa `to` postaje link (REQ-SW-571).
function GameButton({ variant = 'secondary', size, shortcut, to, className = '', children, type = 'button', ...rest }) {
  const classes = ['ui-button', `variant-${resolveButtonVariant(variant)}`, size === 'small' ? 'size-small' : '', className]
    .filter(Boolean)
    .join(' ');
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
