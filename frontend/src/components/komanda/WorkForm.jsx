import { GameButton } from '../ui';
import ReadOnlyNote from './ReadOnlyNote';

// Obrazac Komandnog stola (REQ-SW-1284): FormField polja, greška iznad radnji i jedna glavna radnja koja ostaje vidljiva.
// `readOnly` je razlog: polja ostaju čitljiva, a radnja čuvanja se ne nudi. `submitError` blokira slanje, a `error` je
// odgovor servera poslije kojeg se može pokušati ponovo.
function WorkForm({ children, note, submitLabel, busyLabel, submitVariant = 'primary', busy = false, submitError, error, readOnly, onSubmit, onCancel, cancelLabel = 'Odustani' }) {
  const handleSubmit = (event) => {
    event.preventDefault();
    if (!busy && !readOnly && !submitError) onSubmit(event);
  };
  const problem = submitError || error;
  return (
    <form className="ks-form" onSubmit={handleSubmit} aria-busy={busy || undefined}>
      {readOnly ? <ReadOnlyNote>{readOnly}</ReadOnlyNote> : null}
      <fieldset disabled={busy || Boolean(readOnly)}>{children}</fieldset>
      {note}
      {problem ? <p className="ks-tone-bad" role="alert">! {problem}</p> : null}
      <div className="ks-form-actions">
        {readOnly ? null : (
          <GameButton type="submit" variant={submitVariant} busy={busy} busyLabel={busyLabel} disabled={Boolean(submitError)}>{submitLabel}</GameButton>
        )}
        {onCancel ? <GameButton onClick={onCancel} disabled={busy}>{readOnly ? 'Zatvori' : cancelLabel}</GameButton> : null}
      </div>
    </form>
  );
}

export default WorkForm;
