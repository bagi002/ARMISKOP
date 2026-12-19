import { useEffect, useMemo, useState } from 'react';
import GameModal from './ui/GameModal';
import { GameButton } from './ui';


function ArmyEditorModal({ isOpen, initialDraft, states, isSaving, errorMessage, onClose, onSubmit }) {
  const [name, setName] = useState(initialDraft.name ?? '');
  const [stateId, setStateId] = useState(initialDraft.stateId ?? '');

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    setName(initialDraft.name ?? '');
    setStateId(initialDraft.stateId ?? '');
  }, [initialDraft.name, initialDraft.stateId, isOpen]);

  const sortedStates = useMemo(() => {
    return [...states].sort((left, right) => left.name.localeCompare(right.name, 'sr', { sensitivity: 'base' }));
  }, [states]);

  const handleSubmit = (event) => {
    event.preventDefault();

    onSubmit({
      name: name.trim(),
      stateId: Number(stateId)
    });
  };

  if (!isOpen) {
    return null;
  }

  return (
    <GameModal isOpen eyebrow="Vojska" title="Kreiraj vojsku" onClose={onClose} className="army-modal-card">

        <form className="simulation-form" onSubmit={handleSubmit}>
          <div className="form-grid army-modal-grid">
            <label>
              Naziv vojske
              <input
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="npr. 1. Kopnena brigada"
                required
              />
            </label>

            <label>
              Država
              <select value={stateId} onChange={(event) => setStateId(event.target.value)} required>
                <option value="">Izaberi državu</option>
                {sortedStates.map((state) => (
                  <option key={state.id} value={state.id}>
                    {state.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {errorMessage ? <p className="so-note is-error">{errorMessage}</p> : null}

          <div className="form-actions">
            <GameButton variant="primary" type="submit" disabled={isSaving}>
              {isSaving ? 'Čuvanje...' : 'Kreiraj vojsku'}
            </GameButton>
          </div>
        </form>
    </GameModal>
  );
}

export default ArmyEditorModal;
