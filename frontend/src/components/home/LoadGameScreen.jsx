import { useCallback, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useDeleteKey from '../../hooks/useDeleteKey';
import useMenuKeyboard from '../../hooks/useMenuKeyboard';
import useSavedGames from '../../hooks/useSavedGames';
import { buildLoadGameEntries } from '../../utils/loadGameUi';
import { readSeat } from '../../utils/multiplayerSeat';
import { Chip, ConfirmDialog, GameButton, ViewState } from '../ui';
import LibraryLayout from './LibraryLayout';
import LibraryList from './LibraryList';
import SavedGameDetail from './SavedGameDetail';

const NO_ENTRIES = Object.freeze([]);

function SavedGameRow({ entry }) {
  return (
    <>
      <span className="mm-library-row">
        <span className="mm-library-name" title={entry.name}>{entry.name}</span>
        <Chip tone={entry.mode.tone}>{entry.mode.title}</Chip>
      </span>
      <span className="mm-library-meta">Potez {entry.turnNumber} · {entry.dateLabel} · {entry.lastPlayedLabel}</span>
    </>
  );
}

// Biblioteka "Učitaj partiju" (REQ-SW-584, REQ-SW-960): SP, MP i sačuvane GM partije na jednom spisku lijevo,
// izabrana partija desno. Strelice biraju, Enter otvara, Delete traži potvrdu brisanja, Esc vraća u meni.
function LoadGameScreen({ onBack }) {
  const navigate = useNavigate();
  const { simulations, catalog, error, setError, isLoading, reload, remove } = useSavedGames();
  const [pendingDelete, setPendingDelete] = useState(null);
  const [isDeleting, setDeleting] = useState(false);

  const items = useMemo(
    () => (simulations ? buildLoadGameEntries(simulations, { readSeat }) : NO_ENTRIES),
    [simulations]
  );
  const onActivate = useCallback((entry) => navigate(entry.to), [navigate]);
  const [selectedIndex, setSelectedIndex] = useMenuKeyboard(items, { onActivate, onBack, isPaused: Boolean(pendingDelete) });
  const selected = items[selectedIndex] ?? null;
  useDeleteKey(selected, { hasOpenDialog: Boolean(pendingDelete), onRequest: setPendingDelete });

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await remove(pendingDelete.id);
      setError('');
    } catch (deleteError) {
      setError(deleteError.message);
    } finally {
      setDeleting(false);
      setPendingDelete(null);
    }
  };

  const hasData = Boolean(simulations);
  return (
    <>
      <LibraryLayout id="mm-load-title" title="Učitaj partiju" onBack={onBack}
        intro="SP, MP i sačuvane GM partije. Posljednje igrane su na vrhu."
        isEmpty={hasData && !items.length && !pendingDelete} detailLabel="Izabrana partija"
        list={(
          <ViewState isLoading={isLoading} error={error} hasData={hasData} isEmpty={!items.length} onRetry={reload}
            errorTitle="Partije nisu učitane" loadingMessage="Učitavanje partija…"
            empty={{
              title: 'Još nema sačuvanih partija',
              message: 'Nova partija počinje izborom scenarija i države.',
              action: <GameButton variant="primary" to="/simulations/new">Nova igra</GameButton>
            }}>
            {() => (
              <LibraryList items={items} selectedIndex={selectedIndex} onSelect={setSelectedIndex} onActivate={onActivate} isPaused={Boolean(pendingDelete)}
                label="Sačuvane partije" renderItem={(entry) => <SavedGameRow entry={entry} />} />
            )}
          </ViewState>
        )}
        detail={selected ? (
          <SavedGameDetail entry={selected} catalog={catalog} isDeleting={isDeleting} onDelete={() => setPendingDelete(selected)} />
        ) : null} />
      <ConfirmDialog
        isOpen={Boolean(pendingDelete)}
        title={`Obrisati „${pendingDelete?.name ?? ''}“?`}
        message="Brišu se i sve države, vojske, market i UN podaci ove partije. Ova radnja se ne može poništiti."
        confirmLabel="Obriši partiju"
        tone="red"
        isBusy={isDeleting}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </>
  );
}

export default LoadGameScreen;
