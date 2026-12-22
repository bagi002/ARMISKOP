import { ARMY_VIEWS } from '../../utils/armyPageViewsUi';
import { toArmyTabs } from '../../utils/armyDossierUi';
import { GameTabs } from '../ui';

// Pod-kartice vojske kao GameTabs (REQ-SW-271, REQ-SW-482, REQ-SW-588): broj kao badge, upozorenje kao "!".
// U dosijeu Komandnog stola kartice stoje u traci vojske, pa im ne treba svoj red (`inBar`, REQ-SW-1348).
function ArmyViewNav({ view, badges = {}, groupId, onChange, inBar = false }) {
  const tabs = <GameTabs tabs={toArmyTabs(ARMY_VIEWS, badges)} groupId={groupId} activeKey={view} onChange={onChange} label="Dijelovi stranice vojske" />;
  return inBar ? tabs : <div className="dossier-tabs">{tabs}</div>;
}

export default ArmyViewNav;
