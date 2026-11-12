import { useEffect, useState } from 'react';
import WarModalShell from './WarModalShell';
import WarSideEditor from './WarSideEditor';
import { createEmptyWarDraft } from '../utils/simulationWarsUi';
import { useMultiplayer } from '../context/MultiplayerContext';

function WarEditorModal({ isOpen, participantOptions, isSaving, errorMessage, onClose, onSubmit }) {
  const [draft, setDraft] = useState(createEmptyWarDraft);
  const { ownsState } = useMultiplayer();

  useEffect(() => {
    if (isOpen) {
      setDraft(createEmptyWarDraft());
    }
  }, [isOpen]);

  if (!isOpen) {
    return null;
  }

  const updateDraft = (changes) => setDraft((currentDraft) => ({ ...currentDraft, ...changes }));
  const handleSubmit = (event) => {
    event.preventDefault();
    onSubmit({
      ...draft,
      name: draft.name.trim(),
      sideAName: draft.sideAName.trim(),
      sideBName: draft.sideBName.trim()
    });
  };

  return (
    <WarModalShell
      kicker="Novi sukob"
      title="Kreiraj rat"
      titleId="war-editor-title"
      isBusy={isSaving}
      onClose={onClose}
      className="war-editor-modal"
    >
      <form className="simulation-form" onSubmit={handleSubmit}>
        <label className="war-name-field">
          Naziv rata
          <input
            type="text"
            value={draft.name}
            onChange={(event) => updateDraft({ name: event.target.value })}
            placeholder="npr. Severni granicni rat"
            maxLength={120}
            autoFocus
            disabled={isSaving}
            required
          />
        </label>

        <div className="war-sides-editor-grid">
          <WarSideEditor
            side="A"
            name={draft.sideAName}
            selectedParticipantIds={draft.sideAParticipantIds}
            blockedParticipantIds={draft.sideBParticipantIds}
            participantOptions={participantOptions.filter((option) => ownsState(option.id))}
            isBusy={isSaving}
            onNameChange={(sideAName) => updateDraft({ sideAName })}
            onParticipantsChange={(sideAParticipantIds) => updateDraft({ sideAParticipantIds })}
          />
          <WarSideEditor
            side="B"
            name={draft.sideBName}
            selectedParticipantIds={draft.sideBParticipantIds}
            blockedParticipantIds={draft.sideAParticipantIds}
            participantOptions={participantOptions}
            isBusy={isSaving}
            onNameChange={(sideBName) => updateDraft({ sideBName })}
            onParticipantsChange={(sideBParticipantIds) => updateDraft({ sideBParticipantIds })}
          />
        </div>

        <p className="war-modal-note">
          Svaka strana mora imati najmanje jednog aktera, a isti akter ne moze biti na obe strane. Ucesnici iz rata izlaze
          iskljucivo kroz mirovni sporazum.
        </p>
        {errorMessage ? <p className="form-message error">{errorMessage}</p> : null}

        <div className="form-actions">
          <button type="submit" className="button primary" disabled={isSaving || participantOptions.length < 2}>
            {isSaving ? 'Kreiranje...' : 'Kreiraj rat'}
          </button>
          <button type="button" className="button ghost" onClick={onClose} disabled={isSaving}>
            Odustani
          </button>
        </div>
      </form>
    </WarModalShell>
  );
}

export default WarEditorModal;
