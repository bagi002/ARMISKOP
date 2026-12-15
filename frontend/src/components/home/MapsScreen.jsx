import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { deleteMap, duplicateMap, fetchMapCatalog } from '../../api/mapsApi';
import useMenuKeyboard from '../../hooks/useMenuKeyboard';
import { formatMapSize, formatPlayers, formatStateCount, resolveMapActions, sortMapLibrary } from '../../utils/mapCatalogUi';
import { isDeleteKey } from '../../utils/loadGameUi';
import MapPreview from '../maps/MapPreview';
import { Chip, ConfirmDialog, GameButton, LoadingState } from '../ui';
import MapTileActions from './MapTileActions';

const NO_MAPS = Object.freeze([]);

// Ekran "Mape" glavnog menija (REQ-SW-578, REQ-SW-585, REQ-SW-605): ugradjene i moje mape sa mini-pregledom.
// Enter / Nova igra pokrece partiju s tom mapom; Uredi je sekundarno; Delete brise moju mapu uz potvrdu.
function MapsScreen({ onBack }) {
  const navigate = useNavigate();
  const [maps, setMaps] = useState(null);
  const [error, setError] = useState('');
  const [pendingDelete, setPendingDelete] = useState(null);
  const [isBusy, setBusy] = useState(false);
  const tileRefs = useRef([]);

  const load = useCallback(() => fetchMapCatalog().then((list) => setMaps(sortMapLibrary(list))).catch((loadError) => {
    setError(loadError.message);
    setMaps([]);
  }), []);
  useEffect(() => {
    load();
  }, [load]);

  const items = useMemo(() => maps?.map((map) => ({ ...map, disabled: map.comingSoon })) ?? NO_MAPS, [maps]);
  // Enter pokrece Novu igru s izabranom mapom (REQ-SW-605); Uredi ostaje dugme na plocici.
  const onActivate = useCallback((map) => {
    const { newGamePath } = resolveMapActions(map);
    if (newGamePath) navigate(newGamePath);
  }, [navigate]);
  const [selectedIndex, setSelectedIndex] = useMenuKeyboard(items, { onActivate, onBack: pendingDelete ? undefined : onBack });
  const selected = items[selectedIndex] ?? null;

  useEffect(() => {
    tileRefs.current[selectedIndex]?.focus({ preventScroll: true });
  }, [selectedIndex, maps]);

  useEffect(() => {
    const onKey = (event) => {
      if (!resolveMapActions(selected).canDelete) return;
      if (!isDeleteKey({ key: event.key, targetTag: event.target?.tagName, hasOpenDialog: Boolean(pendingDelete) })) return;
      event.preventDefault();
      setPendingDelete(selected);
    };
    globalThis.addEventListener('keydown', onKey);
    return () => globalThis.removeEventListener('keydown', onKey);
  }, [pendingDelete, selected]);

  const run = async (action) => {
    setBusy(true);
    try {
      await action();
      setError('');
      await load();
    } catch (actionError) {
      setError(actionError.message);
    } finally {
      setBusy(false);
    }
  };
  const duplicate = (map) => run(async () => {
    await duplicateMap(map.id);
    setSelectedIndex(0);
  });
  const confirmDelete = () => run(async () => {
    await deleteMap(pendingDelete.id);
    setPendingDelete(null);
  });

  return (
    <section className="mm-screen mm-maps" aria-labelledby="mm-maps-title">
      <header className="mm-screen-head">
        <button type="button" className="mm-back" onClick={onBack}>‹ Nazad</button>
        <h2 id="mm-maps-title">Mape</h2>
        <p>Gotovi scenariji i tvoje mape: geografija, drzave, gradovi i budzeti.</p>
        <GameButton variant="primary" to="/maps/new">Nova mapa</GameButton>
      </header>
      {error ? <p className="form-message error" role="alert">{error}</p> : null}
      {maps === null ? <LoadingState message="Ucitavanje kataloga..." /> : (
        <div className="mm-tiles mm-map-tiles">
          {items.map((map, index) => (
            <article key={map.id} tabIndex={-1} ref={(element) => { tileRefs.current[index] = element; }}
              className={`mm-tile mm-map-tile${index === selectedIndex ? ' is-selected' : ''}`}
              aria-disabled={map.disabled || undefined}
              onMouseEnter={map.disabled ? undefined : () => setSelectedIndex(index)} style={{ '--mm-delay': `${index * 70}ms` }}>
              <MapPreview mapId={map.id} version={map.updatedAt} />
              <span className="mm-tile-title">{map.name}</span>
              <span className="mm-tile-players">{formatStateCount(map)} · {formatPlayers(map.recommendedPlayers)}</span>
              <span className="mm-map-meta">
                <Chip tone={map.source === 'builtin' ? 'gold' : 'green'}>{map.source === 'builtin' ? 'Ugradjena' : 'Moja'}</Chip>
                <span>{formatMapSize(map.totalKm2)}</span>
                {map.comingSoon ? <Chip tone="gold">Uskoro</Chip> : null}
                {!map.comingSoon && map.startProblem ? <Chip tone="red" title={map.startProblem}>Ne moze u partiju</Chip> : null}
                {map.outdated ? <Chip tone="red" title="Mapa je napravljena starijim generatorom; oblik se moze razlikovati">Zastarjela</Chip> : null}
                {map.fixedGeography ? <Chip tone="gold" title="Granice, gradovi i rijeke su sa stvarne karte; u editoru se uredjuju cetkom">Stvarna geografija</Chip> : null}
              </span>
              <span className="mm-tile-summary">{map.description}</span>
              {!map.disabled ? <MapTileActions map={map} isBusy={isBusy} onDuplicate={duplicate} onDelete={setPendingDelete} /> : null}
            </article>
          ))}
        </div>
      )}
      <ConfirmDialog isOpen={Boolean(pendingDelete)} title={`Obrisati mapu „${pendingDelete?.name ?? ''}”?`}
        message="Mapa se brise iz biblioteke. Partije vec napravljene na ovoj mapi ostaju." confirmLabel="Obrisi mapu"
        tone="red" isBusy={isBusy} onConfirm={confirmDelete} onCancel={() => setPendingDelete(null)} />
    </section>
  );
}

export default MapsScreen;
