import { useRef } from 'react';

function BattleNavigation({ tabs, activeTab, onSelect }) {
  const buttons = useRef([]);
  function onKeyDown(event, index) {
    const next = event.key === 'ArrowRight' ? (index + 1) % tabs.length
      : event.key === 'ArrowLeft' ? (index - 1 + tabs.length) % tabs.length
        : event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : null;
    if (next === null) return;
    event.preventDefault();
    onSelect(tabs[next].key);
    buttons.current[next]?.focus();
  }
  return (
    <nav className="battle-navigation" role="tablist" aria-label="Prikazi bitke">
      {tabs.map((tab, index) => (
        <button key={tab.key} ref={(element) => { buttons.current[index] = element; }}
          id={`battle-tab-${tab.key}`} type="button" role="tab"
          aria-selected={activeTab === tab.key} aria-controls={`battle-panel-${tab.key}`}
          tabIndex={activeTab === tab.key ? 0 : -1}
          onKeyDown={(event) => onKeyDown(event, index)} onClick={() => onSelect(tab.key)}>
          {tab.label}{tab.count !== undefined ? <span>{tab.count}</span> : null}
        </button>
      ))}
    </nav>
  );
}
export default BattleNavigation;
