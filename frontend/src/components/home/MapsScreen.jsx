import { useCallback, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useDeleteKey from '../../hooks/useDeleteKey';
import useMenuKeyboard from '../../hooks/useMenuKeyboard';
import useScenarioCatalog from '../../hooks/useScenarioCatalog';
import { formatStateCount } from '../../utils/mapCatalogUi';
import { resolveScenarioActions, resolveScenarioStatus, sourceLabel } from '../../utils/libraryUi';
import { Chip, ConfirmDialog, GameButton, ViewState } from '../ui';
import LibraryLayout from './LibraryLayout';
import LibraryList from './LibraryList';
import ScenarioDetail from './ScenarioDetail';

const NO_MAPS = Object.freeze([]);

function ScenarioRow({ map }) {
  const status = resolveScenarioStatus(map);
  return (
    <>
      <span className="mm-library-row">
        <span className="mm-library-name" title={map.name}>{map.name}</span>
        {status.label ? <Chip tone={status.kind === 'blocked' ? 'red' : 'neutral'}>{status.label}</Chip> : null}
      </span>
      <span className="mm-library-meta">{sourceLabel(map)} · {formatStateCount(map)}</span>
    </>
  );
}

// Katalog "Scenariji" glavnog menija (REQ-SW-578, REQ-SW-585, REQ-SW-605, REQ-SW-960): spisak lijevo, izabrani
// scenarij desno. Enter / "Pokreni" otvara čarobnjak sa ovom mapom; editor mapa ("Nova mapa", "Uredi") ostaje ovdje.
function MapsScreen({ onBack }) {
  const navigate = useNavigate();
  const { maps, error, isLoading, isBusy, reload, duplicate, remove } = useScenarioCatalog();
  const [pendingDelete, setPendingDelete] = useState(null);

  const items = useMemo(() => maps?.map((map) => ({ ...map, key: map.id, muted: !resolveScenarioStatus(map).canStart })) ?? NO_MAPS, [maps]);
  const onActivate = useCallback((map) => {
    const { startPath } = resolveScenarioActions(map);
    if (startPath) navigate(startPath);
  }, [navigate]);
  const [selectedIndex, setSelectedIndex] = useMenuKeyboard(items, { onActivate, onBack: pendingDelete ? undefined : onBack });
  const selected = items[selectedIndex] ?? null;
  const deletable = selected?.source === 'custom' ? selected : null;
  useDeleteKey(deletable, { hasOpenDialog: Boolean(pendingDelete), onRequest: setPendingDelete });

  const onDuplicate = async (map) => {
    if (await duplicate(map)) setSelectedIndex(0);
  };
  const confirmDelete = async () => {
    await remove(pendingDelete);
    setPendingDelete(null);
  };

  return (
    <>
      <LibraryLayout id="mm-maps-title" title="Scenariji" onBack={onBack}
        intro="Gotovi scenariji i tvoje mape: geografija, države, gradovi i budžeti."
        headAction={<GameButton to="/maps/new">Nova mapa</GameButton>}
        detailLabel="Izabrani scenarij"
        list={(
          <ViewState isLoading={isLoading} error={error} hasData={Boolean(maps)} isEmpty={!items.length} onRetry={reload}
            errorTitle="Katalog scenarija nije učitan" loadingMessage="Učitavanje kataloga…"
            empty={{ title: 'Katalog je prazan', message: 'Napravi prvu mapu u editoru.', action: <GameButton variant="primary" to="/maps/new">Nova mapa</GameButton> }}>
            {() => (
              <LibraryList items={items} selectedIndex={selectedIndex} onSelect={setSelectedIndex} onActivate={onActivate}
                label="Scenariji i mape" renderItem={(map) => <ScenarioRow map={map} />} />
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
