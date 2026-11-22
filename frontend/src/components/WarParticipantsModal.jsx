import { useState } from 'react';
import WarModalShell from './WarModalShell';
import WarSideEditor from './WarSideEditor';
import { GameButton } from './ui';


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
      isBusy={isSaving}
      onClose={onClose}
      className="war-participants-modal"
    >
      <form className="war-kit-form" onSubmit={handleSubmit}>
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

        <p className="so-note">
          Novi ucesnici ulaze u rat na trenutni datum simulacije. Clanice konfederacije ne ulaze automatski, niti konfederacija ulazi
          zbog clanice. Postojeci ucesnici se ne mogu prebaciti na suprotnu stranu.
        </p>
        {errorMessage ? <p className="so-note is-error" role="alert">{errorMessage}</p> : null}

        <div className="ui-modal-actions">
          <GameButton variant="primary" type="submit" disabled={isSaving || participantIds.length === 0}>
            {isSaving ? 'Dodavanje...' : `Dodaj na stranu ${side}`}
          </GameButton>
          <GameButton variant="ghost" onClick={onClose} disabled={isSaving}>
            Odustani
          </GameButton>
        </div>
      </form>
    </WarModalShell>
  );
}

export default WarParticipantsModal;
