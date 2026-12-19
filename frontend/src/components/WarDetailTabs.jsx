import { toGameTabs } from '../utils/dossierUi';
import { GameTabs } from './ui';

// Prikazi rata kao GameTabs (REQ-SW-590): broj bitaka, sporazuma i dogadjaja kao badge.
function WarDetailTabs({ tabs, activeTab, groupId, onSelect }) {
  return (
    <div className="dossier-tabs">
      <GameTabs tabs={toGameTabs(tabs)} groupId={groupId} activeKey={activeTab} onChange={onSelect} label="Prikazi rata" />
    </div>
  );
}

export default WarDetailTabs;
