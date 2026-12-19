import { useEffect, useId, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';

// Mali spisak ispod polja u HUD-u (REQ-SW-953). Nije dijalog: zatvaraju ga Esc, klik van, izlazak fokusa i promjena ekrana.
function HudPopover({ className = '', trigger, title, align = 'start', children, ...rest }) {
  const [isOpen, setOpen] = useState(false);
  const panelId = useId();
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const { pathname } = useLocation();

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!isOpen) return undefined;
    const onPointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [isOpen]);

  // preventDefault: isti Esc ne smije otvoriti i meni pauze.
  const onKeyDown = (event) => {
    if (!isOpen || event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    setOpen(false);
    buttonRef.current?.focus();
  };
  const onBlur = (event) => {
    if (event.relatedTarget && !rootRef.current?.contains(event.relatedTarget)) setOpen(false);
  };

  return (
    <div ref={rootRef} className={`gs-popover-root ${className}`.trim()} onKeyDown={onKeyDown} onBlur={onBlur} {...rest}>
      <button ref={buttonRef} type="button" className="gs-popover-trigger" aria-expanded={isOpen} aria-controls={panelId}
        onClick={() => setOpen((open) => !open)}>
        {trigger}
        <svg className="gs-caret" viewBox="0 0 10 6" width="10" height="6" aria-hidden="true"><path d="M1 1l4 4 4-4" /></svg>
      </button>
      <div id={panelId} className={`gs-popover align-${align}`} hidden={!isOpen}>
        {title ? <h2 className="gs-popover-title">{title}</h2> : null}
        {children({ close: () => setOpen(false) })}
      </div>
    </div>
  );
}

export default HudPopover;
