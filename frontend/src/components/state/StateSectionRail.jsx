import { useRef } from 'react';
import SidebarIcon from '../SidebarIcon';

// Lijeva navigacija sekcija "Moje drzave" (REQ-SW-621): grupe Komanda / Drzava / Teritorija / Sila, bedz broja,
// "!" upozorenja i Alt+broj precica; strelice gore/dolje, Home i End pomjeraju fokus. Na dnu je novac
// (riznica i budzet poslije obracuna), vidljiv dok se sekcija skroluje.
function StateSectionRail({ groups, activeKey, onSelect, money, ...rest }) {
  const itemRefs = useRef([]);
  const flat = groups.flatMap((group) => group.items);

  const focusIndex = (index) => itemRefs.current[(index + flat.length) % flat.length]?.focus();
  const handleKeyDown = (event, index) => {
    if (event.key === 'ArrowDown') focusIndex(index + 1);
    else if (event.key === 'ArrowUp') focusIndex(index - 1);
    else if (event.key === 'Home') focusIndex(0);
    else if (event.key === 'End') focusIndex(flat.length - 1);
    else return;
    event.preventDefault();
  };

  return (
    <nav className="sc-rail" aria-label="Sekcije drzave" {...rest}>
      {groups.map((group) => (
        <div key={group.key} className="sc-rail-group" role="group" aria-label={group.label}>
          <span className="sc-rail-group-label">{group.label}</span>
          {group.items.map((item) => {
            const index = flat.indexOf(item);
            const isActive = item.key === activeKey;
            return (
              <button
                key={item.key}
                ref={(element) => { itemRefs.current[index] = element; }}
                type="button"
                className={`sc-rail-item${isActive ? ' is-active' : ''}${item.alert ? ' has-alert' : ''}`}
                aria-current={isActive ? 'page' : undefined}
                title={[item.alert, item.shortcut ? `Alt+${item.shortcut}` : ''].filter(Boolean).join(' · ') || item.label}
                onClick={() => onSelect(item.key)}
                onKeyDown={(event) => handleKeyDown(event, index)}
              >
                <span className="sc-rail-icon"><SidebarIcon name={item.icon} /></span>
                <span className="sc-rail-label">{item.label}</span>
                {item.alert ? <span className="sc-rail-alert" role="img" aria-label={item.alert}>!</span> : null}
                {item.badge !== null && item.badge !== undefined ? <span className="sc-rail-badge">{item.badge}</span> : null}
              </button>
            );
          })}
        </div>
      ))}
      {money ? (
        <dl className="sc-rail-money" aria-label="Novac drzave">
          <div><dt>Riznica</dt><dd>{money.budget}</dd></div>
          <div className={money.isNegative ? 'is-negative' : ''}><dt>Poslije obracuna</dt><dd>{money.after}</dd></div>
        </dl>
      ) : null}
      <p className="sc-rail-hint"><kbd>[</kbd> <kbd>]</kbd> sekcije · <kbd>Alt</kbd>+<kbd>1–9</kbd></p>
    </nav>
  );
}

export default StateSectionRail;
