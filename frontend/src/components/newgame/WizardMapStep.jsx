import { useEffect, useMemo, useRef, useState } from 'react';
import { fetchMapCatalog } from '../../api/mapsApi';
import useMenuKeyboard from '../../hooks/useMenuKeyboard';
import { formatMapSize, formatPlayers, formatStateCount } from '../../utils/mapCatalogUi';
import MapPreview from '../maps/MapPreview';
import { Chip, LoadingState } from '../ui';

const NO_MAPS = Object.freeze([]);

// Korak 2: mapa iz kataloga (REQ-SW-578/579). Bez mape nova igra ne postoji; generator se ovdje ne otvara.
function WizardMapStep({ selectedId, onChoose, onBack }) {
  const [maps, setMaps] = useState(null);
  const [error, setError] = useState('');
  const tileRefs = useRef([]);

  useEffect(() => {
    fetchMapCatalog().then(setMaps).catch((loadError) => {
      setError(loadError.message);
      setMaps([]);
    });
  }, []);

  const items = useMemo(() => maps?.map((map) => ({ ...map, disabled: map.comingSoon })) ?? NO_MAPS, [maps]);
  const [selectedIndex, setSelectedIndex] = useMenuKeyboard(items, { onActivate: (map) => (map.startProblem ? setError(map.startProblem) : onChoose(map.id)), onBack });
  useEffect(() => {
    const index = items.findIndex((map) => map.id === selectedId && !map.disabled);
    if (index >= 0) setSelectedIndex(index);
  }, [items]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    tileRefs.current[selectedIndex]?.focus({ preventScroll: true });
  }, [selectedIndex, items]);

  if (maps === null) return <LoadingState message="Ucitavanje kataloga..." />;
  return (
    <>
      {error ? <p className="form-message error" role="alert">{error}</p> : null}
      <div className="mm-tiles mm-map-tiles">
        {items.map((map, index) => (
          <button key={map.id} type="button" ref={(element) => { tileRefs.current[index] = element; }}
            className={`mm-tile mm-map-tile${index === selectedIndex ? ' is-selected' : ''}`} style={{ '--mm-delay': `${index * 70}ms` }}
            disabled={map.disabled} onMouseEnter={map.disabled ? undefined : () => setSelectedIndex(index)}
            title={!map.comingSoon ? map.startProblem || undefined : undefined}
            onClick={() => (map.startProblem ? setError(map.startProblem) : onChoose(map.id))}>
            <MapPreview mapId={map.id} />
            <span className="mm-tile-title">{map.name}</span>
            <span className="mm-tile-players">{formatStateCount(map)} · {formatPlayers(map.recommendedPlayers)}</span>
            <span className="mm-map-meta">
              <span>{formatMapSize(map.totalKm2)}</span>
              {map.comingSoon ? <Chip tone="gold">Uskoro</Chip> : null}
              {!map.comingSoon && map.startProblem ? <Chip tone="red">Bez nacionalnosti</Chip> : null}
              {map.outdated ? <Chip tone="red">Zastarjela</Chip> : null}
              {map.fixedGeography ? <Chip tone="gold" title="Granice, gradovi i rijeke su sa stvarne karte; u editoru se uredjuju cetkom">Stvarna geografija</Chip> : null}
            </span>
          </button>
        ))}
      </div>
    </>
  );
}

export default WizardMapStep;
