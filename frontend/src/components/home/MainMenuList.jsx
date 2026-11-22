import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';

function MenuItemContent({ item }) {
  return (
    <>
      <span className="mm-item-marker" aria-hidden="true" />
      <span className="mm-item-text">
        <span className="mm-item-label">
          {item.label}
          {item.badge ? <span className="mm-badge">{item.badge}</span> : null}
        </span>
        {item.detail ? <span className="mm-item-detail">{item.detail}</span> : null}
      </span>
    </>
  );
}

// Vertikalni meni: izabrana stavka ima fokus, mis i tastatura dijele isti izbor (REQ-SW-569).
function MainMenuList({ items, selectedIndex, onSelect, onActivate, label }) {
  const itemRefs = useRef([]);

  useEffect(() => {
    itemRefs.current[selectedIndex]?.focus({ preventScroll: true });
  }, [selectedIndex, items]);

  return (
    <nav className="mm-list" aria-label={label}>
      {items.map((item, index) => {
        const className = `mm-item${index === selectedIndex ? ' is-selected' : ''}${item.disabled ? ' is-disabled' : ''}`;
        const shared = {
          className,
          ref: (element) => { itemRefs.current[index] = element; },
          onMouseEnter: () => !item.disabled && onSelect(index),
          style: { '--mm-delay': `${index * 60}ms` }
        };
        if (item.to && !item.disabled) {
          return <Link key={item.key} to={item.to} {...shared}><MenuItemContent item={item} /></Link>;
        }
        return (
          <button key={item.key} type="button" disabled={item.disabled} onClick={() => onActivate(item)} {...shared}>
            <MenuItemContent item={item} />
          </button>
        );
      })}
    </nav>
  );
}

export default MainMenuList;
