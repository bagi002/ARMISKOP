import { useState } from 'react';
import { isNameTaken } from '../utils/economyEngine.js';
import { GameButton } from './ui';


function FactoryNameEditor({
  name,
  otherNames,
  isBusy,
  onRename,
  entityLabel = 'fabriku',
  takenMessage = 'Fabrika sa ovim imenom već postoji u gradu.',
  maxLength = 60
}) {
  const [draftName, setDraftName] = useState(null);
  const isEditing = draftName !== null;
  const trimmedName = (draftName ?? '').trim();
  const isTaken = isEditing && isNameTaken(trimmedName, otherNames);
  const isUnchanged = trimmedName === name;

  if (!isEditing) {
    return (
      <div className="city-factory-title">
        <h3 title={name}>{name}</h3>
        <button
          type="button"
          className="city-factory-icon-button"
          title={`Preimenuj ${entityLabel}`}
          aria-label={`Preimenuj ${entityLabel} ${name}`}
          onClick={() => setDraftName(name)}
        >
          ✎
        </button>
      </div>
    );
  }

  const submit = async (event) => {
    event.preventDefault();
    if (isUnchanged) {
      setDraftName(null);
      return;
    }
    if (await onRename(trimmedName)) setDraftName(null);
  };

  return (
    <form className="city-factory-rename" onSubmit={submit}>
      <input
        type="text"
        value={draftName}
        maxLength={maxLength}
        aria-label={`Novo ime: ${entityLabel}`}
        aria-invalid={isTaken}
        onChange={(event) => setDraftName(event.target.value)}
        onKeyDown={(event) => event.key === 'Escape' && setDraftName(null)}
        autoFocus
      />
      <div className="city-factory-rename-actions">
        <GameButton variant="primary" type="submit" disabled={isBusy || trimmedName === '' || isTaken}>
          {isBusy ? 'Čuvanje...' : 'Sačuvaj'}
        </GameButton>
        <GameButton variant="ghost" onClick={() => setDraftName(null)}>Odustani</GameButton>
      </div>
      {isTaken ? <p className="so-note is-error">{takenMessage}</p> : null}
    </form>
  );
}

export default FactoryNameEditor;
