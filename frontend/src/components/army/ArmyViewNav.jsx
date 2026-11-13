import SidebarIcon from '../SidebarIcon';
import { ARMY_VIEWS } from '../../utils/armyPageViewsUi';

// Lepljiva navigacija pod-kartica vojske sa ikonicom, brojem i oznakom upozorenja; isti izgled kao
// navigacija sekcija drzave (REQ-SW-271, REQ-SW-482).
function ArmyViewNav({ view, badges = {}, onChange }) {
  return (
    <nav className="state-section-nav army-view-nav" role="tablist" aria-label="Delovi stranice vojske">
      {ARMY_VIEWS.map((option) => {
        const badge = badges[option.key];
        const isActive = view === option.key;
        return (
          <button
            key={option.key}
            type="button"
            role="tab"
            aria-selected={isActive}
            className={`state-section-tab ${isActive ? 'active' : ''}`}
            title={badge?.title}
            onClick={() => onChange(option.key)}
          >
            <SidebarIcon name={option.icon} />
            <span>{option.label}</span>
            {badge ? <span className="state-section-count">{badge.text}</span> : null}
            {badge?.alert ? <span className="state-section-alert" aria-label={badge.alert}>!</span> : null}
          </button>
        );
      })}
    </nav>
  );
}

export default ArmyViewNav;
