import { useState } from 'react';
import WarModalShell from './WarModalShell';
import { useMultiplayer } from '../context/MultiplayerContext';
import { canActForWarSide } from '../utils/multiplayerWarUi';

function WarRenameModal({ war, isSaving, errorMessage, onClose, onSubmit }) {
  const [draft, setDraft] = useState({ name: war.name, sideAName: war.sideAName, sideBName: war.sideBName });
  const updateDraft = (changes) => setDraft((currentDraft) => ({ ...currentDraft, ...changes }));
  const multiplayer = useMultiplayer();
  const canRenameA = canActForWarSide(war.sideA, multiplayer);
  const canRenameB = canActForWarSide(war.sideB, multiplayer);

  const handleSubmit = (event) => {
    event.preventDefault();
    onSubmit({
      name: draft.name.trim(),
      sideAName: draft.sideAName.trim(),
      sideBName: draft.sideBName.trim()
    });
  };

  return (
    <WarModalShell
      kicker="Izmena rata"
      title="Nazivi rata i strana"
      titleId="war-rename-title"
      isBusy={isSaving}
      onClose={onClose}
      className="war-rename-modal"
    >
      <form className="simulation-form" onSubmit={handleSubmit}>
        <label>
          Naziv rata
          <input
            type="text"
            value={draft.name}
            onChange={(event) => updateDraft({ name: event.target.value })}
            maxLength={120}
            autoFocus
            disabled={isSaving}
            required
          />
        </label>

        <div className="war-rename-grid">
          <label>
            Naziv strane A
            <input
              type="text"
              value={draft.sideAName}
              onChange={(event) => updateDraft({ sideAName: event.target.value })}
              maxLength={80}
              disabled={isSaving || !canRenameA}
              required
            />
          </label>
          <label>
            Naziv strane B
            <input
              type="text"
              value={draft.sideBName}
              onChange={(event) => updateDraft({ sideBName: event.target.value })}
              maxLength={80}
              disabled={isSaving || !canRenameB}
              required
            />
          </label>
        </div>

        <p className="war-modal-note">
          Izmena menja samo citljive nazive. Strane postojecih ucesnika i istorijski datumi ostaju nepromenjeni.
          {multiplayer.isMultiplayer ? ' Naziv protivnicke strane menja njen igrac.' : ''}
        </p>
        {errorMessage ? <p className="form-message error">{errorMessage}</p> : null}

        <div className="form-actions">
          <button type="submit" className="button primary" disabled={isSaving}>
            {isSaving ? 'Cuvanje...' : 'Sacuvaj izmene'}
          </button>
          <button type="button" className="button ghost" onClick={onClose} disabled={isSaving}>
            Odustani
          </button>
        </div>
      </form>
    </WarModalShell>
  );
}

export default WarRenameModal;
