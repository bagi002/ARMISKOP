import { ARMY_VIEWS } from '../../utils/armyPageViewsUi';

// Pod-kartice stranice vojske; broj i oznaka upozorenja po kartici (REQ-SW-271).
function ArmyViewNav({ view, badges = {}, onChange }) {
  return (
    <nav className="army-view-nav" role="tablist" aria-label="Delovi stranice vojske">
      {ARMY_VIEWS.map((option) => {
        const badge = badges[option.key];
        return (
          <button
            key={option.key}
            type="button"
            role="tab"
            aria-selected={view === option.key}
            className={view === option.key ? 'active' : ''}
            onClick={() => onChange(option.key)}
          >
            {option.label}
            {badge ? <span className={`army-view-badge ${badge.tone ?? ''}`} title={badge.title}>{badge.text}</span> : null}
          </button>
        );
      })}
    </nav>
  );
}

export default ArmyViewNav;
