import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { deleteSimulation, fetchSimulations } from '../../api/simulationsApi';
import useMenuKeyboard from '../../hooks/useMenuKeyboard';
import { buildLoadGameEntries, isDeleteKey } from '../../utils/loadGameUi';
import { readSeat } from '../../utils/multiplayerSeat';
import { ConfirmDialog, LoadingState } from '../ui';
import LoadGameBriefing from './LoadGameBriefing';
import MainMenuList from './MainMenuList';

const NO_ENTRIES = Object.freeze([]);

// Stavka menija za partiju: ime, mod, potez i "Nastavi kao" kada ovaj racunar ima zapamceno sjediste.
function toMenuItem(entry) {
  return {
    key: entry.key,
    label: entry.name,
    badge: entry.mode.title,
    detail: `${entry.continueAs ? `${entry.actionLabel} · ` : ''}Potez ${entry.turnNumber} · ${entry.dateLabel}`,
    to: entry.to,
    entry
  };
}

// Ekran "Ucitaj partiju" (REQ-SW-584, UI-03): partije lijevo kao meni (strelice, Enter ucitava, Delete brise),
// brifing izabrane partije desno; brisanje uz potvrdu igre (ConfirmDialog).
function LoadGameScreen({ onBack }) {
  const navigate = useNavigate();
  const [simulations, setSimulations] = useState(null);
  const [error, setError] = useState('');
  const [pendingDelete, setPendingDelete] = useState(null);
  const [isDeleting, setDeleting] = useState(false);

  useEffect(() => {
    fetchSimulations().then(setSimulations).catch((loadError) => {
      setError(loadError.message);
      setSimulations([]);
    });
  }, []);

  const items = useMemo(
    () => (simulations ? buildLoadGameEntries(simulations, { readSeat }).map(toMenuItem) : NO_ENTRIES),
    [simulations]
  );
  const onActivate = useCallback((item) => navigate(item.to), [navigate]);
  const [selectedIndex, setSelectedIndex] = useMenuKeyboard(items, { onActivate, onBack: pendingDelete ? undefined : onBack });
  const selected = items[selectedIndex]?.entry ?? null;

  useEffect(() => {
    const onKey = (event) => {
      if (!selected || !isDeleteKey({ key: event.key, targetTag: event.target?.tagName, hasOpenDialog: Boolean(pendingDelete) })) return;
      event.preventDefault();
      setPendingDelete(selected);
    };
    globalThis.addEventListener('keydown', onKey);
    return () => globalThis.removeEventListener('keydown', onKey);
  }, [pendingDelete, selected]);

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await deleteSimulation(pendingDelete.id);
      setSimulations((list) => list.filter((simulation) => Number(simulation.id) !== pendingDelete.id));
      setError('');
    } catch (deleteError) {
      setError(deleteError.message);
    } finally {
      setDeleting(false);
      setPendingDelete(null);
    }
  };

  return (
    <section className="mm-screen mm-load" aria-labelledby="mm-load-title">
      <header className="mm-screen-head">
        <button type="button" className="mm-back" onClick={onBack}>‹ Nazad</button>
        <h2 id="mm-load-title">Ucitaj partiju</h2>
        <p>Posljednje igrane partije su na vrhu.</p>
      </header>
      {error ? <p className="form-message error" role="alert">{error}</p> : null}
      {simulations === null ? <LoadingState message="Ucitavanje partija..." /> : (
        <div className="mm-load-grid">
          {items.length ? (
            <MainMenuList items={items} selectedIndex={selectedIndex} onSelect={setSelectedIndex} onActivate={onActivate} label="Sacuvane partije" />
          ) : <span />}
          <LoadGameBriefing entry={selected} isDeleting={isDeleting} onDelete={() => setPendingDelete(selected)} />
        </div>
      )}
      <ConfirmDialog
        isOpen={Boolean(pendingDelete)}
        title={`Obrisati „${pendingDelete?.name ?? ''}”?`}
        message="Brisu se i sve drzave, vojske, market i UN podaci ove partije. Ova radnja se ne moze ponistiti."
        confirmLabel="Obrisi partiju"
        tone="red"
        isBusy={isDeleting}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </section>
  );
}

export default LoadGameScreen;
