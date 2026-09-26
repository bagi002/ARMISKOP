// Kartice unutar stranice (npr. Gradovi / Fabrike / Upravljanje na stranici drzave).
function EconomyTabs({ tabs, activeKey, onChange }) {
  return (
    <div className="economy-tabs" role="tablist">
      {tabs.map((tab) => (
        <button
          key={tab.key}
          type="button"
          role="tab"
          aria-selected={tab.key === activeKey}
          className={`economy-tab ${tab.key === activeKey ? 'active' : ''}`}
          onClick={() => onChange(tab.key)}
        >
          {tab.label}
          {tab.count !== undefined ? <span className="economy-tab-count">{tab.count}</span> : null}
          {tab.alert ? <span className="economy-tab-alert" title={tab.alert}>!</span> : null}
        </button>
      ))}
    </div>
  );
}

export default EconomyTabs;
