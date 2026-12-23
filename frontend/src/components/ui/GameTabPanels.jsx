import { useRef } from 'react';
import { usePanelEntrance } from '../../hooks/useTabMotion';
import { gameTabIds } from '../../utils/uiKit';

function GameTabPanels({ tabs, groupId, activeKey, className, children, renderPanel }) {
  const activePanel = useRef(null);
  usePanelEntrance(tabs.findIndex((tab) => tab.key === activeKey), () => activePanel.current);
  return tabs.map((tab) => {
    const { tabId, panelId } = gameTabIds(groupId, tab.key);
    const active = tab.key === activeKey;
    return (
      <div key={tab.key} ref={active ? activePanel : undefined} id={panelId} role="tabpanel" aria-labelledby={tabId}
        hidden={!active} tabIndex={active ? 0 : undefined} className={active ? className : undefined}>
        {renderPanel ? renderPanel(tab.key) : active ? children : null}
      </div>
    );
  });
}

export default GameTabPanels;
