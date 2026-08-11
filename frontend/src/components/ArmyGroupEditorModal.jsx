import { useEffect, useState } from 'react';
import { resolveArmyGroupDisplayName } from '../utils/armyGroupNameUi';
import { armyGroupTypeOptions } from '../utils/simulationArmyDetailsUi';

function ArmyGroupEditorModal({
  isOpen,
  mode,
  initialDraft,
  parentGroupOptions,
  isSaving,
  errorMessage,
  onClose,
  onSubmit
}) {
  const [name, setName] = useState('');
  const [type, setType] = useState('unit');
  const [parentGroupId, setParentGroupId] = useState('');

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    setName(initialDraft.name ?? '');
    setType(initialDraft.type ?? 'unit');
    setParentGroupId(initialDraft.parentGroupId ? String(initialDraft.parentGroupId) : '');
  }, [initialDraft.name, initialDraft.parentGroupId, initialDraft.type, isOpen]);

  if (!isOpen) {
    return null;
  }

  const isEditMode = mode === 'edit';

  const handleSubmit = (event) => {
    event.preventDefault();

    onSubmit({
      name: name.trim(),
      type,
      parentGroupId: parentGroupId ? Number(parentGroupId) : null
    });
  };

  return (
    <div className="modal-overlay" role="presentation" onClick={onClose}>
      <section
        className="panel-card modal-card army-modal-card"
        role="dialog"
        aria-modal="true"
        aria-label={isEditMode ? 'Izmeni grupu' : 'Kreiraj grupu'}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-header">
          <h2>{isEditMode ? 'Izmeni grupu/jedinicu' : 'Kreiraj novu grupu/jedinicu'}</h2>
          <button type="button" className="button ghost" onClick={onClose} disabled={isSaving}>
            Zatvori
          </button>
        </div>

        <form className="simulation-form" onSubmit={handleSubmit}>
          <div className="form-grid army-modal-grid">
            <label>
              Naziv
              <input
                type="text"
                className="army-group-name-input"
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
              />
            </label>

            <label>
              Tip
              <select value={type} onChange={(event) => setType(event.target.value)} disabled={isEditMode}>
                {armyGroupTypeOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Nadredjena grupa
              <select value={parentGroupId} onChange={(event) => setParentGroupId(event.target.value)}>
                <option value="">(root nivo)</option>
                {parentGroupOptions.map((group) => (
                  <option key={group.id} value={group.id}>
                    {resolveArmyGroupDisplayName(group)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {errorMessage ? <p className="form-message error">{errorMessage}</p> : null}

          <div className="form-actions">
            <button type="submit" className="button primary" disabled={isSaving}>
              {isSaving ? 'Cuvanje...' : isEditMode ? 'Sacuvaj izmene' : 'Kreiraj grupu'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default ArmyGroupEditorModal;
