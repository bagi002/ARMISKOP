import { useRef } from 'react';
import { useSlidingLine } from '../../hooks/useTabMotion';
import { gameTabIds, moveTabIndex } from '../../utils/uiKit';

// Tabovi po WAI-ARIA obrascu: strelice, Home i End mijenjaju tab i fokus (REQ-SW-571).
// `alert` (REQ-SW-587): crveni "!" uz tab sa opisom upozorenja (npr. okupirani gradovi); `hint` je opis taba u tooltipu (REQ-SW-591).
function GameTabs({ tabs, activeKey, onChange, label, groupId, asFilter = false, orientation = 'horizontal' }) {
  const tabRefs = useRef([]);
  const activeIndex = Math.max(0, tabs.findIndex((tab) => tab.key === activeKey));

  useSlidingLine(activeKey, () => tabRefs.current[activeIndex]);

  function handleKeyDown(event) {
    const focusedIndex = tabRefs.current.indexOf(event.target);
    const current = focusedIndex >= 0 ? focusedIndex : activeIndex;
    const next = moveTabIndex(tabs.length, current, event.key);
    if (next === current) return;
    event.preventDefault();
    onChange(tabs[next].key);
    tabRefs.current[next]?.focus();
  }

  return (
    <div className="ui-tabs" role={asFilter ? 'group' : 'tablist'} aria-label={label} aria-orientation={!asFilter && orientation === 'vertical' ? orientation : undefined} onKeyDown={handleKeyDown}>
      {tabs.map((tab, index) => {
        const ids = groupId ? gameTabIds(groupId, tab.key) : null;
        return (
          <button
            key={tab.key}
            ref={(element) => { tabRefs.current[index] = element; }}
            type="button"
            role={asFilter ? undefined : 'tab'}
            id={asFilter ? undefined : ids?.tabId}
            aria-controls={asFilter ? undefined : ids?.panelId}
            className="ui-tab"
            aria-selected={asFilter ? undefined : index === activeIndex}
            aria-pressed={asFilter ? index === activeIndex : undefined}
            tabIndex={asFilter || index === activeIndex ? 0 : -1}
            onClick={() => onChange(tab.key)}
            title={tab.alert || tab.hint || undefined}
          >
            {tab.label}
            {tab.badge !== undefined && tab.badge !== null ? <span className="ui-chip tone-gold">{tab.badge}</span> : null}
            {tab.alert ? <span className="ui-chip tone-red" aria-label={tab.alert}>!</span> : null}
          </button>
        );
      })}
    </div>
  );
}

export default GameTabs;
