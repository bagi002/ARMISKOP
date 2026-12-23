import { useRef } from 'react';

const NEXT_KEYS = new Set(['ArrowRight', 'ArrowDown']);
const PREVIOUS_KEYS = new Set(['ArrowLeft', 'ArrowUp']);

// Navigacija sekcija "Moje države" (REQ-SW-621, REQ-SW-956): jedan vodoravni red ispod zaglavlja, umjesto druge
// bočne trake pored menija igre. Grupe Komanda / Država / Teritorija / Sila su odvojene crtom, uz bedž broja,
// "!" upozorenja i Alt+broj prečice. Strelice, Home i End pomjeraju fokus; sekcija se bira Enterom ili klikom,
// pa se teške sekcije ne učitavaju dok se fokus samo pomjera.
function StateSectionNav({ groups, activeKey, onSelect, ...rest }) {
  const itemRefs = useRef([]);
  const flat = groups.flatMap((group) => group.items);

  const focusIndex = (index) => itemRefs.current[(index + flat.length) % flat.length]?.focus();
  const handleKeyDown = (event, index) => {
    if (NEXT_KEYS.has(event.key)) focusIndex(index + 1);
    else if (PREVIOUS_KEYS.has(event.key)) focusIndex(index - 1);
    else if (event.key === 'Home') focusIndex(0);
    else if (event.key === 'End') focusIndex(flat.length - 1);
    else return;
    event.preventDefault();
  };

  return (
    <nav className="sc-nav" aria-label="Sekcije države" {...rest}>
      {groups.map((group) => (
        <div key={group.key} className="sc-nav-group" role="group" aria-label={group.label}>
          {group.items.map((item) => {
            const index = flat.indexOf(item);
            const isActive = item.key === activeKey;
            return (
              <button
                key={item.key}
                ref={(element) => { itemRefs.current[index] = element; }}
                type="button"
                data-preload-tab={item.key}
                className={`ui-tab sc-nav-item${isActive ? ' is-active' : ''}${item.alert ? ' has-alert' : ''}`}
                aria-current={isActive ? 'page' : undefined}
                aria-keyshortcuts={item.shortcut ? `Alt+${item.shortcut}` : undefined}
                title={[item.alert, item.shortcut ? `Alt+${item.shortcut}` : ''].filter(Boolean).join(' · ') || item.label}
                onClick={() => onSelect(item.key)}
                onKeyDown={(event) => handleKeyDown(event, index)}
              >
                <span className="sc-nav-label">{item.label}</span>
                {item.badge !== null && item.badge !== undefined ? <span className="sc-nav-badge">{item.badge}</span> : null}
                {item.alert ? <span className="sc-nav-alert" role="img" aria-label={item.alert}>!</span> : null}
              </button>
            );
          })}
        </div>
      ))}
      <p className="sc-nav-hint" aria-hidden="true"><kbd>[</kbd> <kbd>]</kbd> · <kbd>Alt</kbd>+<kbd>1–9</kbd></p>
    </nav>
  );
}

export default StateSectionNav;
