import { gameTabIds } from '../../utils/uiKit';

function GameTabPanels({ tabs, groupId, activeKey, className, children }) {
  return tabs.map((tab) => {
    const { tabId, panelId } = gameTabIds(groupId, tab.key);
    const active = tab.key === activeKey;
    return (
      <div key={tab.key} id={panelId} role="tabpanel" aria-labelledby={tabId}
        hidden={!active} tabIndex={active ? 0 : undefined} className={active ? className : undefined}>
        {active ? children : null}
      </div>
    );
  });
}

export default GameTabPanels;
