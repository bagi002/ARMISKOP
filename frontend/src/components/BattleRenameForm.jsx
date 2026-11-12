import { useState } from 'react';
import { resolveBattleRename } from '../utils/battleContactUi';

// Ime bitke se daje automatski ("Bitka kod <grad>"), a moze se izmijeniti (REQ-SW-353).
function BattleRenameForm({ battle, isBusy, onRename }) {
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState('');

  if (draft === null) {
    return (
      <button type="button" className="button ghost small" disabled={isBusy} onClick={() => setDraft(battle.name)}>
        Promijeni ime
      </button>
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
      <button type="submit" className="button primary small" disabled={isBusy}>Sacuvaj</button>
      <button type="button" className="button ghost small" disabled={isBusy} onClick={() => { setDraft(null); setError(''); }}>Odustani</button>
      {error ? <span className="form-message error">{error}</span> : null}
    </form>
  );
}

export default BattleRenameForm;
