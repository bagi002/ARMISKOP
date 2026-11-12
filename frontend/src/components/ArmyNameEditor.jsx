import { useState } from 'react';
import { renameArmy } from '../api/armyNameApi';

const MAX_ARMY_NAME_LENGTH = 60;

// Naslov vojske sa promjenom imena (REQ-SW-460): olovka otvara polje, Enter cuva, Escape odustaje.
function ArmyNameEditor({ army, simulationId }) {
  const [name, setName] = useState(army.name);
  const [draft, setDraft] = useState(army.name);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  const open = () => {
    setDraft(name);
    setError('');
    setIsEditing(true);
  };
  const save = async () => {
    const trimmed = draft.trim();
    if (!trimmed || trimmed === name) {
      setIsEditing(false);
      return;
    }
    setIsSaving(true);
    setError('');
    try {
      const updated = await renameArmy(simulationId, army.id, trimmed);
      setName(updated?.name ?? trimmed);
      setIsEditing(false);
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setIsSaving(false);
    }
  };

  if (!isEditing) {
    return (
      <h1 className="army-name-heading">
        {name}
        <button type="button" className="button ghost army-name-edit" onClick={open} title="Promijeni ime vojske" aria-label="Promijeni ime vojske">✎</button>
      </h1>
    );
  }
  return (
    <form className="army-name-form" onSubmit={(event) => { event.preventDefault(); save(); }}>
      <input
        autoFocus
        value={draft}
        maxLength={MAX_ARMY_NAME_LENGTH}
        disabled={isSaving}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => { if (event.key === 'Escape') setIsEditing(false); }}
        aria-label="Novo ime vojske"
      />
      <button type="submit" className="button primary" disabled={isSaving || !draft.trim()}>{isSaving ? 'Cuvanje...' : 'Sacuvaj'}</button>
      <button type="button" className="button ghost" onClick={() => setIsEditing(false)} disabled={isSaving}>Odustani</button>
      {error ? <span className="form-message error">{error}</span> : null}
    </form>
  );
}

export default ArmyNameEditor;
