import { useEffect, useMemo, useState } from 'react';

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
    <div className="modal-overlay" role="presentation" onClick={onClose}>
      <section
        className="panel-card modal-card army-modal-card"
        role="dialog"
        aria-modal="true"
        aria-label="Kreiraj vojsku"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-header">
          <h2>Kreiraj vojsku</h2>
          <button type="button" className="button ghost" onClick={onClose} disabled={isSaving}>
            Zatvori
          </button>
        </div>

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
              Drzava
              <select value={stateId} onChange={(event) => setStateId(event.target.value)} required>
                <option value="">Izaberi drzavu</option>
                {sortedStates.map((state) => (
                  <option key={state.id} value={state.id}>
                    {state.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {errorMessage ? <p className="form-message error">{errorMessage}</p> : null}

          <div className="form-actions">
            <button type="submit" className="button primary" disabled={isSaving}>
              {isSaving ? 'Cuvanje...' : 'Kreiraj vojsku'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default ArmyEditorModal;
