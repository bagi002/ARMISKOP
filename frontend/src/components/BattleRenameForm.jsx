import { useState } from 'react';
import { resolveBattleRename } from '../utils/battleContactUi';
import { GameButton } from './ui';


// Ime bitke se daje automatski ("Bitka kod <grad>"), a može se izmijeniti (REQ-SW-353).
function BattleRenameForm({ battle, isBusy, onRename }) {
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState('');

  if (draft === null) {
    return (
      <GameButton variant="ghost" size="small" disabled={isBusy} onClick={() => setDraft(battle.name)}>
        Promijeni ime
      </GameButton>
    );
  }

  const submit = async (event) => {
    event.preventDefault();
    const { name, error: validationError } = resolveBattleRename(battle.name, draft);
    setError(validationError);
    if (validationError) return;
    if (name && !(await onRename(name))) return;
    setDraft(null);
  };

  return (
    <form className="battle-rename-form" onSubmit={submit}>
      <label>
        <span>Ime bitke</span>
        <input type="text" value={draft} maxLength={120} autoFocus onChange={(event) => setDraft(event.target.value)} />
      </label>
      <GameButton variant="primary" size="small" type="submit" busy={isBusy} busyLabel="Čuvanje…">Sačuvaj</GameButton>
      <GameButton variant="ghost" size="small" disabled={isBusy} onClick={() => { setDraft(null); setError(''); }}>Odustani</GameButton>
      {error ? <span className="so-note is-error" role="alert">{error}</span> : null}
    </form>
  );
}

export default BattleRenameForm;
