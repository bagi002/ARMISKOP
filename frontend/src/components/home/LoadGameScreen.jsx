import { useCallback, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useDeleteKey from '../../hooks/useDeleteKey';
import useMenuKeyboard from '../../hooks/useMenuKeyboard';
import useSavedGames from '../../hooks/useSavedGames';
import { formatRoundedCurrency } from '../../utils/displayNumber';
import { buildLoadGameEntries } from '../../utils/loadGameUi';
import { readSeat } from '../../utils/multiplayerSeat';
import { Chip, ConfirmDialog, GameButton, ViewState } from '../ui';
import LibraryLayout from './LibraryLayout';
import LibraryList from './LibraryList';
import SavedGameDetail from './SavedGameDetail';
import { matchesSearch } from '../../utils/searchText';

const NO_ENTRIES = Object.freeze([]);

function SavedGameRow({ entry }) {
  return (
    <>
      <span className="mm-library-row">
        <span className="mm-library-name" title={entry.name}>{entry.name}</span>
        <Chip tone={entry.mode.tone}>{entry.mode.title}</Chip>
      </span>
      {entry.myState ? <span className="mm-library-meta is-state">{entry.myState.name} · {formatRoundedCurrency(entry.myState.treasury)}</span> : null}
      <span className="mm-library-meta">Potez {entry.turnNumber} · {entry.dateLabel} · {entry.lastPlayedLabel}</span>
    </>
  );
}

// Biblioteka "Učitaj partiju" (REQ-SW-584, REQ-SW-960): SP, MP i sačuvane GM partije na jednom spisku lijevo,
// izabrana partija desno. Strelice biraju, Enter otvara, Delete traži potvrdu brisanja, Esc vraća u meni.
function LoadGameScreen({ onBack, desk = false }) {
  const navigate = useNavigate();
  const { simulations, catalog, error, setError, isLoading, reload, remove } = useSavedGames();
  const [pendingDelete, setPendingDelete] = useState(null);
  const [isDeleting, setDeleting] = useState(false);
  const [query, setQuery] = useState('');

  const allItems = useMemo(
    () => (simulations ? buildLoadGameEntries(simulations, { readSeat }) : NO_ENTRIES),
    [simulations]
  );
  const items = useMemo(() => allItems.filter((entry) => matchesSearch(query, `${entry.name} ${entry.myState?.name ?? ''} ${entry.mapLabel} ${entry.mode.title}`)), [allItems, query]);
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
      <LibraryLayout id="mm-load-title" title={desk ? 'Biblioteka partija' : 'Učitaj partiju'} onBack={onBack} desk={desk}
        intro={desk ? undefined : 'SP, MP i sačuvane GM partije. Posljednje igrane su na vrhu.'}
        isEmpty={hasData && !allItems.length && !pendingDelete} detailLabel="Izabrana partija"
        list={(
          <>
            {desk && allItems.length > 0 ? <label className="ks-library-search">
              <span>Pretraži partije</span>
              <input type="search" value={query} placeholder="Naziv, država, mapa ili način igre" onChange={(event) => {
                setQuery(event.target.value);
                setSelectedIndex(0);
              }} />
            </label> : null}
            <ViewState isLoading={isLoading} error={error} hasData={hasData} isEmpty={!items.length} onRetry={reload}
              errorTitle="Partije nisu učitane" loadingMessage="Učitavanje partija…"
              empty={allItems.length ? {
                title: 'Nema partija za ovu pretragu',
                action: <GameButton variant="ghost" onClick={() => setQuery('')}>Očisti pretragu</GameButton>
              } : {
                title: 'Još nema sačuvanih partija',
                message: 'Nova partija počinje izborom scenarija i države.',
                action: <GameButton variant="primary" to="/simulations/new">Nova igra</GameButton>
              }}>
              {() => (
                <LibraryList items={items} selectedIndex={selectedIndex} onSelect={setSelectedIndex} onActivate={onActivate} isPaused={Boolean(pendingDelete)}
                  preserveTypingFocus={desk} label="Sačuvane partije" renderItem={(entry) => <SavedGameRow entry={entry} />} />
              )}
            </ViewState>
          </>
        )}
        detail={selected ? (
          <SavedGameDetail desk={desk} entry={selected} catalog={catalog} isDeleting={isDeleting} onDelete={() => setPendingDelete(selected)} />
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
