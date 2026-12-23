import { useState } from 'react';
import WarModalShell from './WarModalShell';
import WarSideEditor from './WarSideEditor';
import { WAR_SIDE_ROLES } from '../utils/simulationWarsUi';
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
      kicker="Proširenje sukoba"
      title="Dodaj učesnike u rat"
      isBusy={isSaving}
      onClose={onClose}
      className="war-participants-modal"
    >
      <form className="war-kit-form" onSubmit={handleSubmit}>
        <div className="war-side-toggle" role="radiogroup" aria-label="Strana rata">
          {[
            { key: 'A', tag: WAR_SIDE_ROLES.A, label: war.sideAName },
            { key: 'B', tag: WAR_SIDE_ROLES.B, label: war.sideBName }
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
              <span className="war-side-tag">{option.tag}</span>
              <strong>{option.label}</strong>
            </button>
          ))}
        </div>

        <WarSideEditor
          side={side}
          tag="Novi učesnici"
          name={side === 'A' ? war.sideAName : war.sideBName}
          selectedParticipantIds={participantIds}
          blockedParticipantIds={[]}
          participantOptions={availableParticipantOptions}
          isBusy={isSaving}
          onNameChange={null}
          onParticipantsChange={setParticipantIds}
        />

        <p className="so-note">
          Novi učesnici ulaze u rat na trenutni datum simulacije. Članice konfederacije ne ulaze automatski, niti konfederacija ulazi
          zbog članice. Postojeći učesnici se ne mogu prebaciti na suprotnu stranu.
        </p>
        {errorMessage ? <p className="so-note is-error" role="alert">{errorMessage}</p> : null}

        <div className="ui-modal-actions">
          <GameButton variant="primary" type="submit" busy={isSaving} busyLabel="Dodavanje…" disabled={participantIds.length === 0}>
            {`Dodaj na stranu: ${side === 'A' ? war.sideAName : war.sideBName}`}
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
