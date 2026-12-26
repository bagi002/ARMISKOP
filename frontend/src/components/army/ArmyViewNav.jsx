import { ARMY_VIEWS } from '../../utils/armyPageViewsUi';
import { toArmyTabs } from '../../utils/armyDossierUi';
import { GameTabs } from '../ui';

// Pod-kartice vojske kao GameTabs (REQ-SW-271, REQ-SW-482, REQ-SW-588): broj kao badge, upozorenje kao "!".
// Kartice stoje u traci vojske (REQ-SW-1348).
function ArmyViewNav({ view, badges = {}, groupId, onChange }) {
  return <GameTabs tabs={toArmyTabs(ARMY_VIEWS, badges)} groupId={groupId} activeKey={view} onChange={onChange} label="Dijelovi stranice vojske" />;
}

export default ArmyViewNav;
