import { toUnGameTabs } from '../utils/unScreenUi';
import { GameTabs } from './ui';

// Glavni tabovi UN stranice (REQ-SW-208, REQ-SW-591): GameTabs sa brojem stavki koje traze paznju.
function UnMainNav({ tabs, activeTab, onSelect, groupId }) {
  return (
    <div className="dossier-tabs">
      <GameTabs groupId={groupId} label="UN oblasti rada" tabs={toUnGameTabs(tabs)} activeKey={activeTab} onChange={onSelect} />
    </div>
  );
}

export default UnMainNav;
