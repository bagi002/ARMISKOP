import { useState } from 'react';
import WarModalShell from './WarModalShell';
import WarSideEditor from './WarSideEditor';

function WarParticipantsModal({ war, availableParticipantOptions, isSaving, errorMessage, onClose, onSubmit }) {
  const [side, setSide] = useState('A');
  const [participantIds, setParticipantIds] = useState([]);

  const handleSubmit = (event) => {
    event.preventDefault();

    if (participantIds.length === 0) {
      return;
    }

    onSubmit({ side, participantIds });
  };

  return (
    <WarModalShell
      kicker="Prosirenje sukoba"
      title="Dodaj ucesnike u rat"
      titleId="war-participants-title"
      isBusy={isSaving}
      onClose={onClose}
      className="war-participants-modal"
    >
      <form className="simulation-form" onSubmit={handleSubmit}>
        <div className="war-side-toggle" role="radiogroup" aria-label="Strana rata">
          {[
            { key: 'A', label: war.sideAName },
            { key: 'B', label: war.sideBName }
          ].map((option) => (
            <button
              key={option.key}
              type="button"
              role="radio"
              aria-checked={side === option.key}
              className={`war-side-toggle-button side-${option.key.toLowerCase()} ${side === option.key ? 'active' : ''}`}
              onClick={() => setSide(option.key)}
              disabled={isSaving}
            >
              <span className="war-side-tag">Strana {option.key}</span>
              <strong>{option.label}</strong>
            </button>
          ))}
        </div>

        <WarSideEditor
          side={side}
          name={side === 'A' ? war.sideAName : war.sideBName}
          selectedParticipantIds={participantIds}
          blockedParticipantIds={[]}
          participantOptions={availableParticipantOptions}
          isBusy={isSaving}
          onNameChange={null}
          onParticipantsChange={setParticipantIds}
        />

        <p className="war-modal-note">
          Novi ucesnici ulaze u rat na trenutni datum simulacije. Clanice konfederacije ne ulaze automatski, niti konfederacija ulazi
          zbog clanice. Postojeci ucesnici se ne mogu prebaciti na suprotnu stranu.
        </p>
        {errorMessage ? <p className="form-message error">{errorMessage}</p> : null}

        <div className="form-actions">
          <button type="submit" className="button primary" disabled={isSaving || participantIds.length === 0}>
            {isSaving ? 'Dodavanje...' : `Dodaj na stranu ${side}`}
          </button>
          <button type="button" className="button ghost" onClick={onClose} disabled={isSaving}>
            Odustani
          </button>
        </div>
      </form>
    </WarModalShell>
  );
}

export default WarParticipantsModal;
