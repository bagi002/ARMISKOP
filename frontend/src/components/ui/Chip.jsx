import { resolveTone } from '../../utils/uiKit';

// Mala oznaka: mod, AI drzava, status ili igrac (sa `color` dobija boju igraca i tacku) (REQ-SW-571).
function Chip({ tone = 'neutral', color, className = '', children, ...rest }) {
  const style = color ? { '--ui-chip-color': color } : undefined;
  return (
    <span className={`ui-chip tone-${resolveTone(tone)}${color ? ' has-color' : ''} ${className}`.trim()} style={style} {...rest}>
      {color ? <span className="ui-chip-dot" aria-hidden="true" /> : null}
      {children}
    </span>
  );
}

export default Chip;
