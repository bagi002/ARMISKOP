import { useEffect, useMemo, useState } from 'react';
import { createEmptyMemberBudgetDraft, resolveInitialMemberBudgets } from '../utils/simulationStatesUi';
import StateDebtSnapshot from './StateDebtSnapshot';

function StateEditorModal({
  isOpen,
  mode,
  initialDraft,
  availableMemberStates,
  isSaving,
  isDeleting = false,
  debtSummary = null,
  errorMessage,
  onClose,
  onSubmit,
  onDelete
}) {
  const [name, setName] = useState(initialDraft.name ?? '');
  const [type, setType] = useState(initialDraft.type ?? 'standard');
  const [memberBudgets, setMemberBudgets] = useState(() => resolveInitialMemberBudgets(initialDraft));
  const serializedMemberBudgets = JSON.stringify(initialDraft.memberBudgets ?? []);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    setName(initialDraft.name ?? '');
    setType(initialDraft.type ?? 'standard');
    setMemberBudgets(resolveInitialMemberBudgets(initialDraft));
  }, [initialDraft.name, initialDraft.type, isOpen, serializedMemberBudgets]);

  const isConfederation = useMemo(() => {
    if (mode === 'edit') {
      return initialDraft.type === 'confederation';
    }
    return type === 'confederation';
  }, [initialDraft.type, mode, type]);

  const submitLabel = mode === 'create' ? 'Kreiraj drzavu' : 'Sacuvaj izmene';
  const modalTitle = mode === 'create' ? 'Kreiraj drzavu' : 'Uredi drzavu';
  const isBusy = isSaving || isDeleting;

  const handleMemberChange = (index, field, value) => {
    setMemberBudgets((previous) =>
      previous.map((entry, currentIndex) => (currentIndex !== index ? entry : { ...entry, [field]: value }))
    );
  };

  const handleAddMember = () => {
    setMemberBudgets((previous) => [...previous, createEmptyMemberBudgetDraft()]);
  };

  const handleDeleteMember = (index) => {
    setMemberBudgets((previous) => previous.filter((_, currentIndex) => currentIndex !== index));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const normalizedMembers = memberBudgets
      .filter((entry) => entry.stateId !== '')
      .map((entry) => ({
        stateId: Number(entry.stateId),
        contributionPercent: Number(entry.contributionPercent)
      }));

    onSubmit({
      name: name.trim(),
      type,
      memberBudgets: normalizedMembers
    });
  };

  if (!isOpen) {
    return null;
  }

  return (
    <div className="modal-overlay" role="presentation" onClick={onClose}>
      <section
        className="panel-card modal-card"
        role="dialog"
        aria-modal="true"
        aria-label={modalTitle}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-header">
          <h2>{modalTitle}</h2>
          <button type="button" className="button ghost" onClick={onClose} disabled={isBusy}>
            Zatvori
          </button>
        </div>

        <form className="simulation-form" onSubmit={handleSubmit}>
          <div className="form-grid modal-form-grid">
            <label>
              Naziv drzave
              <input
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="npr. Savezna Republika Jug"
                required
              />
            </label>

            {mode === 'create' ? (
              <label>
                Tip drzave
                <select value={type} onChange={(event) => setType(event.target.value)}>
                  <option value="standard">Obicna drzava</option>
                  <option value="confederation">Konfederacija</option>
                </select>
              </label>
            ) : (
              <label>
                Tip drzave
                <input type="text" value={isConfederation ? 'Konfederacija' : 'Obicna drzava'} readOnly />
              </label>
            )}
          </div>

          {mode === 'edit' ? <StateDebtSnapshot debtSummary={debtSummary} /> : null}

          {isConfederation ? (
            <div className="members-editor-section">
              <div className="members-editor-header">
                <h3>Clanice konfederacije i procenat budzeta po potezu</h3>
                <button type="button" className="button secondary" onClick={handleAddMember} disabled={isBusy}>
                  Dodaj clanicu
                </button>
              </div>

              {memberBudgets.length === 0 ? <p className="muted-text">Konfederacija trenutno nema clanice.</p> : null}

              {memberBudgets.map((memberDraft, index) => (
                <div className="member-budget-row" key={`member-${index}`}>
                  <label>
                    Drzava clanica
                    <select
                      value={memberDraft.stateId}
                      onChange={(event) => handleMemberChange(index, 'stateId', event.target.value)}
                    >
                      <option value="">Izaberi drzavu</option>
                      {availableMemberStates.map((state) => (
                        <option key={state.id} value={state.id}>
                          {state.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label>
                    Budzet ka konfederaciji po potezu (%)
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      value={memberDraft.contributionPercent}
                      onChange={(event) => handleMemberChange(index, 'contributionPercent', event.target.value)}
                      required
                    />
                  </label>

                  <button
                    type="button"
                    className="button ghost member-delete-button"
                    onClick={() => handleDeleteMember(index)}
                    disabled={isBusy}
                  >
                    Ukloni
                  </button>
                </div>
              ))}
            </div>
          ) : null}

          {errorMessage ? <p className="form-message error">{errorMessage}</p> : null}

          <div className={`form-actions ${mode === 'edit' ? 'state-form-actions' : ''}`}>
            {mode === 'edit' && typeof onDelete === 'function' ? (
              <button type="button" className="button danger" onClick={onDelete} disabled={isBusy}>
                {isDeleting ? 'Brisanje...' : 'Obrisi drzavu'}
              </button>
            ) : null}

            <button type="submit" className="button primary" disabled={isBusy}>
              {isSaving ? 'Cuvanje...' : submitLabel}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default StateEditorModal;
