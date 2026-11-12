// Kartice podesavanja mandata; uz naziv kratka vrednost (npr. broj ukljucenih ciljeva).
function DirectiveTabs({ tabs, active, onChange }) {
  return (
    <div className="dir-tabs" role="tablist">
      {tabs.map((tab) => (
        <button key={tab.key} type="button" role="tab" aria-selected={active === tab.key}
          className={active === tab.key ? 'active' : ''} onClick={() => onChange(tab.key)}>
          <span>{tab.label}</span>
          {tab.badge !== undefined ? <small>{tab.badge}</small> : null}
        </button>
      ))}
    </div>
  );
}

export default DirectiveTabs;
