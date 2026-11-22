// Jedinstvena greska ucitavanja / akcije (REQ-SW-620): isti ritam kao EmptyState, crveni akcent.
function ErrorState({ title = 'Greska', message, action }) {
  return (
    <div className="ui-error" role="alert">
      <span className="ui-error-mark" aria-hidden="true" />
      <h3>{title}</h3>
      {message ? <p>{message}</p> : null}
      {action ?? null}
    </div>
  );
}

export default ErrorState;
