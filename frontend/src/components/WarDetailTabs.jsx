function WarDetailTabs({ tabs, activeTab, onSelect }) {
  return (
    <div className="wars-tabs" role="tablist" aria-label="Prikazi rata">
      {tabs.map((tab) => (
        <button
          key={tab.key}
          type="button"
          role="tab"
          aria-selected={activeTab === tab.key}
          className={activeTab === tab.key ? 'active' : ''}
          onClick={() => onSelect(tab.key)}
        >
          {tab.label}
          {tab.count === undefined ? null : <span>{tab.count}</span>}
        </button>
      ))}
    </div>
  );
}

export default WarDetailTabs;
