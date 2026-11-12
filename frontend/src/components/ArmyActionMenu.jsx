import { useEffect, useRef, useState } from 'react';

const MENU_WIDTH = 290;

// Padajuci meni akcija; meni je position: fixed da ga ne sece tabela ili dijagram sa skrolom.
function ArmyActionMenu({ label = 'Akcije', items, className = '' }) {
  const buttonRef = useRef(null);
  const menuRef = useRef(null);
  const [position, setPosition] = useState(null);
  const visibleItems = items.filter(Boolean);

  useEffect(() => {
    if (!position) return undefined;
    const close = (event) => {
      if (event.type === 'keydown' && event.key !== 'Escape') return;
      if (event.type === 'mousedown' && (menuRef.current?.contains(event.target) || buttonRef.current?.contains(event.target))) return;
      setPosition(null);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [position]);

  const toggle = () => {
    if (position) {
      setPosition(null);
      return;
    }
    const rect = buttonRef.current.getBoundingClientRect();
    const estimatedHeight = visibleItems.length * 56 + 12;
    const opensUp = rect.bottom + estimatedHeight > window.innerHeight && rect.top > estimatedHeight;
    setPosition({
      top: opensUp ? rect.top - estimatedHeight - 4 : rect.bottom + 4,
      left: Math.max(8, Math.min(rect.right - MENU_WIDTH, window.innerWidth - MENU_WIDTH - 8))
    });
  };

  const run = (item) => {
    setPosition(null);
    item.onClick();
  };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className={`button ghost army-action-menu-toggle ${className}`}
        aria-haspopup="menu"
        aria-expanded={Boolean(position)}
        onClick={toggle}
      >
        {label} <span aria-hidden="true">▾</span>
      </button>
      {position ? (
        <div ref={menuRef} className="army-action-menu" role="menu" style={{ top: position.top, left: position.left, width: MENU_WIDTH }}>
          {visibleItems.map((item) => (
            <button
              key={item.key}
              type="button"
              role="menuitem"
              className={`army-action-menu-item ${item.tone ?? ''}`}
              disabled={Boolean(item.disabledReason)}
              title={item.disabledReason || item.title}
              onClick={() => run(item)}
            >
              <span className="army-action-menu-icon" aria-hidden="true">{item.icon ?? '•'}</span>
              <span className="army-action-menu-text">
                <strong>{item.label}</strong>
                {item.disabledReason || item.description ? <small>{item.disabledReason || item.description}</small> : null}
              </span>
            </button>
          ))}
        </div>
      ) : null}
    </>
  );
}

export default ArmyActionMenu;
