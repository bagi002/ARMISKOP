import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useDeleteKey from '../../hooks/useDeleteKey';
import useMenuKeyboard from '../../hooks/useMenuKeyboard';
import useScenarioCatalog from '../../hooks/useScenarioCatalog';
import { buildScenarioItems, groupScenariosByStatus, resolveScenarioActions } from '../../utils/libraryUi';
import { ConfirmDialog, GameButton, ViewState } from '../ui';
import LibraryLayout from './LibraryLayout';
import LibraryList from './LibraryList';
import ScenarioDetail from './ScenarioDetail';
import ScenarioRow from './ScenarioRow';
import ScenarioSoonToggle from './ScenarioSoonToggle';

// Katalog "Scenariji" glavnog menija (REQ-SW-578, REQ-SW-585, REQ-SW-605, REQ-SW-960, REQ-SW-1403): spisak lijevo,
// izabrani scenarij desno. Redoslijed: spremni, moje mape koje traže dopunu, pa sklopljeno "Uskoro".
function MapsScreen({ onBack }) {
  const navigate = useNavigate();
  const { maps, error, isLoading, isBusy, reload, duplicate, remove } = useScenarioCatalog();
  const [pendingDelete, setPendingDelete] = useState(null);
  const [showSoon, setShowSoon] = useState(false);
  const pendingSelectId = useRef(null);

  const groups = useMemo(() => groupScenariosByStatus(maps), [maps]);
  const items = useMemo(() => buildScenarioItems(groups, showSoon), [groups, showSoon]);
  const onActivate = useCallback((map) => {
    const { startPath } = resolveScenarioActions(map);
    if (startPath) navigate(startPath);
  }, [navigate]);
  const [selectedIndex, setSelectedIndex] = useMenuKeyboard(items, { onActivate, onBack, isPaused: Boolean(pendingDelete) });
  useEffect(() => {
    if (!pendingSelectId.current) return;
    const index = items.findIndex((map) => map.id === pendingSelectId.current);
    if (index >= 0) {
      setSelectedIndex(index);
      pendingSelectId.current = null;
    }
  }, [items, setSelectedIndex]);
  const selected = items[selectedIndex] ?? null;
  const deletable = selected?.source === 'custom' ? selected : null;
  useDeleteKey(deletable, { hasOpenDialog: Boolean(pendingDelete), onRequest: setPendingDelete });

  const onDuplicate = async (map) => {
    const created = await duplicate(map);
    if (!created) return;
    if (created?.id) pendingSelectId.current = created.id;
    else setSelectedIndex(0);
  };
  const confirmDelete = async () => {
    await remove(pendingDelete);
    setPendingDelete(null);
  };
  const noReady = Boolean(maps) && groups.ordered.length > 0 && !groups.ready.length;

  return (
    <>
      <LibraryLayout id="mm-maps-title" title="Scenariji" onBack={onBack}
        intro="Gotovi scenariji i tvoje mape: geografija, države, gradovi i budžeti."
        headAction={<GameButton to="/maps/new">Nova mapa</GameButton>}
        isEmpty={Boolean(maps) && !groups.ordered.length && !pendingDelete} detailLabel="Izabrani scenarij"
        list={(
          <ViewState isLoading={isLoading} error={error} hasData={Boolean(maps)} isEmpty={!groups.ordered.length} onRetry={reload}
            errorTitle="Katalog scenarija nije učitan" loadingMessage="Učitavanje kataloga…"
            empty={{ title: 'Katalog je prazan', message: 'Napravi prvu mapu u editoru.', action: <GameButton variant="primary" to="/maps/new">Nova mapa</GameButton> }}>
            {() => (
              <>
                {noReady ? (
                  <p className="mm-library-status mm-scenario-notice" role="status">
                    Nijedan scenarij još nije spreman za igru. Dopuni postojeću mapu ili napravi novu u editoru.
                  </p>
                ) : null}
                {items.length ? (
                  <LibraryList items={items} selectedIndex={selectedIndex} onSelect={setSelectedIndex} onActivate={onActivate} isPaused={Boolean(pendingDelete)}
                    label="Scenariji i mape" renderItem={(map) => <ScenarioRow map={map} />} />
                ) : null}
                <ScenarioSoonToggle count={groups.soon.length} isOpen={showSoon} onToggle={() => setShowSoon((value) => !value)} />
              </>
            )}
          </ViewState>
        )}
        detail={selected ? <ScenarioDetail map={selected} isBusy={isBusy} onDuplicate={onDuplicate} onDelete={setPendingDelete} /> : null} />
      <ConfirmDialog isOpen={Boolean(pendingDelete)} title={`Obrisati mapu „${pendingDelete?.name ?? ''}“?`}
        message="Mapa se briše iz kataloga. Partije već napravljene na ovoj mapi ostaju." confirmLabel="Obriši mapu"
        tone="red" isBusy={isBusy} onConfirm={confirmDelete} onCancel={() => setPendingDelete(null)} />
    </>
  );
}

export default MapsScreen;
