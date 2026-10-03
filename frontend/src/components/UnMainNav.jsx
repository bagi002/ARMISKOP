// Glavni tabovi UN stranice sa oznakom broja stavki koje traze paznju (REQ-SW-208).
function UnMainNav({ tabs, activeTab, onSelect }) {
  return (
    <nav className="un-main-nav" role="tablist" aria-label="UN oblasti rada">
      {tabs.map((tab) => {
        const isActive = activeTab === tab.key;
        return (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={isActive}
            className={`un-main-tab${isActive ? ' is-active' : ''}`}
            onClick={() => onSelect(tab.key)}
          >
            <span className="un-main-tab-title">
              <strong>{tab.label}</strong>
              {tab.badge > 0 ? <span className={`un-main-tab-badge is-${tab.badgeTone}`}>{tab.badge}</span> : null}
            </span>
            <small>{tab.hint}</small>
          </button>
        );
      })}
    </nav>
  );
}

export default UnMainNav;
