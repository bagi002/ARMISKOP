import { useState } from 'react';
import { renameArmy } from '../api/armyNameApi';
import { GameButton } from './ui';


const MAX_ARMY_NAME_LENGTH = 60;

// Naslov vojske sa promjenom imena (REQ-SW-460): olovka otvara polje, Enter cuva, Escape odustaje.
function ArmyNameEditor({ army, simulationId, onRenamed = null }) {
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
      onRenamed?.(updated?.name ?? trimmed);
      setIsEditing(false);
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setIsSaving(false);
    }
  };

  if (!isEditing) {
    return (
      <h1 className="ui-title army-name-heading">
        {name}
        <GameButton variant="ghost" className="army-name-edit" onClick={open} title="Promijeni ime vojske" aria-label="Promijeni ime vojske">✎</GameButton>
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
      <GameButton variant="primary" type="submit" busy={isSaving} busyLabel="Čuvanje…" disabled={!draft.trim()}>Sačuvaj</GameButton>
      <GameButton variant="ghost" onClick={() => setIsEditing(false)} disabled={isSaving}>Odustani</GameButton>
      {error ? <span className="form-message error">{error}</span> : null}
    </form>
  );
}

export default ArmyNameEditor;
