import { useRef } from 'react';
import { moveTabIndex } from '../../utils/uiKit';

// Tabovi po WAI-ARIA obrascu: strelice, Home i End mijenjaju tab i fokus (REQ-SW-571).
// `alert` (REQ-SW-587): crveni "!" uz tab sa opisom upozorenja (npr. okupirani gradovi); `hint` je opis taba u tooltipu (REQ-SW-591).
function GameTabs({ tabs, activeKey, onChange, label }) {
  const tabRefs = useRef([]);
  const activeIndex = Math.max(0, tabs.findIndex((tab) => tab.key === activeKey));

  function handleKeyDown(event) {
    const next = moveTabIndex(tabs.length, activeIndex, event.key);
    if (next === activeIndex) return;
    event.preventDefault();
    onChange(tabs[next].key);
    tabRefs.current[next]?.focus();
  }

  return (
    <div className="ui-tabs" role="tablist" aria-label={label} onKeyDown={handleKeyDown}>
      {tabs.map((tab, index) => (
        <button
          key={tab.key}
          ref={(element) => { tabRefs.current[index] = element; }}
          type="button"
          role="tab"
          className="ui-tab"
          aria-selected={index === activeIndex}
          tabIndex={index === activeIndex ? 0 : -1}
          onClick={() => onChange(tab.key)}
          title={tab.alert || tab.hint || undefined}
        >
          {tab.label}
          {tab.badge !== undefined && tab.badge !== null ? <span className="ui-chip tone-gold">{tab.badge}</span> : null}
          {tab.alert ? <span className="ui-chip tone-red" aria-label={tab.alert}>!</span> : null}
        </button>
      ))}
    </div>
  );
}

export default GameTabs;
