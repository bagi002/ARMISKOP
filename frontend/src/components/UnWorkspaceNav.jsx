// Podnavigacija radnih celina kao segmentirana kontrola u zaglavlju taba (REQ-SW-208).
function UnWorkspaceNav({ label, items, activeItem, onSelect }) {
  return (
    <nav className="un-workspace-nav" aria-label={label}>
      {items.map((item) => (
        <button
          key={item.key}
          type="button"
          title={item.hint}
          className={`un-workspace-link${activeItem === item.key ? ' is-active' : ''}`}
          aria-current={activeItem === item.key ? 'page' : undefined}
          onClick={() => onSelect(item.key)}
        >
          {item.label}
          {item.count !== undefined ? (
            <span className={`un-workspace-count${item.isAttention ? ' is-attention' : ''}`}>{item.count}</span>
          ) : null}
        </button>
      ))}
    </nav>
  );
}

export default UnWorkspaceNav;
