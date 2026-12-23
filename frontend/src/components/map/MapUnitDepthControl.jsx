import { UNIT_DEPTH_OPTIONS } from '../../utils/mapRenderer/mapZoomLevels.js';

// Izbor dubine jedinica sa strane mape (REQ-SW-490, Stab REQ-SW-955): koji nivo formacije se crta, nezavisno od zuma.
function MapUnitDepthControl({ title = 'Nivo', value, onChange }) {
  return (
    <div className="map-unit-depth" data-ui-variant="stab" role="group" aria-label="Nivo jedinica na mapi">
      <span className="map-unit-depth-title">{title}</span>
      {UNIT_DEPTH_OPTIONS.map((option) => (
        <button
          key={String(option.value)}
          type="button"
          className={option.value === value ? 'is-active' : ''}
          aria-pressed={option.value === value}
          aria-label={option.label}
          title={option.value === 'auto' ? 'Nivo jedinica prati zum mape' : `Prikaži ${option.label.toLowerCase()} (manje jedinice se spajaju u njih)`}
          onClick={() => onChange(option.value)}
        >
          <strong>{option.short}</strong>
          <small>{option.label}</small>
        </button>
      ))}
    </div>
  );
}

export default MapUnitDepthControl;
