import { ARMY_VIEWS } from '../../utils/armyPageViewsUi';
import { toArmyTabs } from '../../utils/armyDossierUi';
import { GameTabs } from '../ui';

// Pod-kartice vojske kao GameTabs (REQ-SW-271, REQ-SW-482, REQ-SW-588): broj kao badge, upozorenje kao "!".
function ArmyViewNav({ view, badges = {}, groupId, onChange }) {
  return (
    <div className="dossier-tabs">
      <GameTabs tabs={toArmyTabs(ARMY_VIEWS, badges)} groupId={groupId} activeKey={view} onChange={onChange} label="Dijelovi stranice vojske" />
    </div>
  );
}

export default ArmyViewNav;
