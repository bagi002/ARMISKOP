function UnWorkspaceNav({ label, items, activeItem, onSelect }) {
  return (
    <nav className="un-workspace-nav" aria-label={label}>
      {items.map((item) => (
        <button
          key={item.key}
          type="button"
          className={`un-workspace-link${activeItem === item.key ? ' is-active' : ''}`}
          aria-current={activeItem === item.key ? 'page' : undefined}
          onClick={() => onSelect(item.key)}
        >
          <span className="un-workspace-link-main">
            <strong>{item.label}</strong>
            {item.count !== undefined ? <span className="un-workspace-count">{item.count}</span> : null}
          </span>
          <small>{item.hint}</small>
        </button>
      ))}
    </nav>
  );
}

export default UnWorkspaceNav;
