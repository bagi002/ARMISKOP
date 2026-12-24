import { toGameTabs } from '../utils/dossierUi';
import { GameTabs } from './ui';

// Prikazi rata kao GameTabs (REQ-SW-590): broj bitaka, sporazuma i dogadjaja kao badge.
function WarDetailTabs({ tabs, activeTab, groupId, onSelect, inBar = false }) {
  const items = <GameTabs tabs={toGameTabs(tabs)} groupId={groupId} activeKey={activeTab} onChange={onSelect} label="Prikaži rata" />;
  return inBar ? items : <div className="dossier-tabs">{items}</div>;
}

export default WarDetailTabs;
