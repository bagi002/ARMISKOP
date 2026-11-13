import { UNIT_DEPTH_OPTIONS } from '../../utils/mapRenderer/mapZoomLevels.js';
import '../../styles/map-unit-depth.css';

// Izbor dubine jedinica sa strane mape (REQ-SW-490): koji nivo formacije se crta, nezavisno od zuma.
function MapUnitDepthControl({ value, onChange }) {
  return (
    <div className="map-unit-depth" role="group" aria-label="Nivo jedinica na mapi">
      <span className="map-unit-depth-title">Nivo</span>
      {UNIT_DEPTH_OPTIONS.map((option) => (
        <button
          key={String(option.value)}
          type="button"
          className={option.value === value ? 'is-active' : ''}
          aria-pressed={option.value === value}
          title={option.value === 'auto' ? 'Nivo jedinica prati zum mape' : `Prikazi ${option.label.toLowerCase()} (manje jedinice se spajaju u njih)`}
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
