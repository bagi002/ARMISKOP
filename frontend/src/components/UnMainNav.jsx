import { toUnGameTabs } from '../utils/unScreenUi';
import { GameTabs } from './ui';

// Glavni tabovi UN stranice (REQ-SW-208, REQ-SW-591): GameTabs sa brojem stavki koje traze paznju.
function UnMainNav({ tabs, activeTab, onSelect, groupId }) {
  return (
    <nav className="un-main-nav" aria-label="UN">
      <GameTabs orientation="vertical" groupId={groupId} label="UN oblasti rada" tabs={toUnGameTabs(tabs)} activeKey={activeTab} onChange={onSelect} />
    </nav>
  );
}

export default UnMainNav;
