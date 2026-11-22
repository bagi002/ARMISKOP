import { useId } from 'react';

// Tooltip na hover i fokus (REQ-SW-571); opis je dostupan citacima ekrana preko aria-describedby.

function Tooltip({ content, children }) {
  const id = useId();
  return (
    <span className="ui-tooltip" aria-describedby={id}>
      {children}
      <span id={id} role="tooltip" className="ui-tooltip-bubble">{content}</span>
    </span>
  );
}

export default Tooltip;
