import HudPopover from '../../shell/HudPopover';

function MoreGroup({ title, items, isActive, onPick, close }) {
  if (!items.length) return null;
  return (
    <>
      <h2 className="gs-popover-title">{title}</h2>
      <ul className="gs-popover-list">
        {items.map((item) => (
          <li key={item.key}>
            <button type="button" aria-current={isActive(item) ? 'true' : undefined} title={item.hint} onClick={() => { close(); onPick(item.key); }}>
              <span className="gs-popover-name">{item.label}</span>
              {item.badge || item.count ? <span className="gs-popover-value">{item.badge ?? item.count}</span> : null}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

// "Još" u Odnosima (REQ-SW-1285): rjeđi filteri i svi prikazi koji su u postojećem ekranu zasebni tabovi.
function RelationsMore({ panels, activePanel, onPanel, filters = [], onFilter }) {
  return (
    <HudPopover className="ks-more" align="end" trigger="Još">
      {({ close }) => (
        <>
          <MoreGroup title="Prikaži" items={panels} isActive={(item) => item.key === activePanel} onPick={onPanel} close={close} />
          <MoreGroup title="Suzi spisak" items={filters} isActive={() => false} onPick={onFilter} close={close} />
        </>
      )}
    </HudPopover>
  );
}

export default RelationsMore;
