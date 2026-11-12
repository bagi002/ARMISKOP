import SidebarIcon from '../SidebarIcon';

// Lepljiva navigacija sekcija drzave sa ikonicom, brojem i oznakom upozorenja (REQ-SW-259).
function StateSectionNav({ tabs, activeKey, onChange }) {
  return (
    <nav className="state-section-nav" role="tablist" aria-label="Sekcije drzave">
      {tabs.map((tab) => {
        const isActive = tab.key === activeKey;
        return (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={isActive}
            className={`state-section-tab ${isActive ? 'active' : ''} ${tab.alert ? 'has-alert' : ''}`}
            onClick={() => onChange(tab.key)}
            title={tab.alert || undefined}
          >
            <SidebarIcon name={tab.icon} />
            <span>{tab.label}</span>
            {tab.count !== undefined ? <span className="state-section-count">{tab.count}</span> : null}
            {tab.alert ? <span className="state-section-alert" aria-label={tab.alert}>!</span> : null}
          </button>
        );
      })}
    </nav>
  );
}

export default StateSectionNav;
