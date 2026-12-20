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
// Stavke sa `tier: 'secondary'` (REQ-SW-959) idu u mirniji red pri dnu, ali ostaju u istom redoslijedu tastature.
function MainMenuList({ items, selectedIndex, onSelect, onActivate, label }) {
  const itemRefs = useRef([]);

  useEffect(() => {
    itemRefs.current[selectedIndex]?.focus({ preventScroll: true });
  }, [selectedIndex, items]);

  const renderItem = (item, index) => {
    const className = `mm-item${index === selectedIndex ? ' is-selected' : ''}${item.disabled ? ' is-disabled' : ''}${item.tier === 'secondary' ? ' is-secondary' : ''}`;
    const shared = {
      className,
      'data-menu-key': item.key,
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
  };

  const indexed = items.map((item, index) => [item, index]);
  const primary = indexed.filter(([item]) => item.tier !== 'secondary');
  const secondary = indexed.filter(([item]) => item.tier === 'secondary');

  return (
    <nav className="mm-list" aria-label={label}>
      {primary.map(([item, index]) => renderItem(item, index))}
      {secondary.length ? (
        <div className="mm-list-secondary" role="group" aria-label="Alati">
          {secondary.map(([item, index]) => renderItem(item, index))}
        </div>
      ) : null}
    </nav>
  );
}

export default MainMenuList;
