import { useState } from 'react';
import WarModalShell from './WarModalShell';
import { useMultiplayer } from '../context/MultiplayerContext';
import { canActForWarSide } from '../utils/multiplayerWarUi';
import { GameButton } from './ui';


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
      kicker="Izmjena rata"
      title="Nazivi rata i strana"
      isBusy={isSaving}
      onClose={onClose}
      className="war-rename-modal"
    >
      <form className="war-kit-form" onSubmit={handleSubmit}>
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
            Naziv strane koja je objavila rat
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
            Naziv napadnute strane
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

        <p className="so-note">
          Izmjena mijenja samo čitljive nazive. Strane postojećih učesnika i istorijski datumi ostaju nepromijenjeni.
          {multiplayer.usesSeats ? ' Naziv protivničke strane mijenja njen igrač.' : ''}
        </p>
        {errorMessage ? <p className="so-note is-error" role="alert">{errorMessage}</p> : null}

        <div className="ui-modal-actions">
          <GameButton variant="primary" type="submit" busy={isSaving} busyLabel="Čuvanje…">
            Sačuvaj izmjene
          </GameButton>
          <GameButton variant="ghost" onClick={onClose} disabled={isSaving}>
            Odustani
          </GameButton>
        </div>
      </form>
    </WarModalShell>
  );
}

export default WarRenameModal;
