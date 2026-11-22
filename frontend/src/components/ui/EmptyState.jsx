// Prazno stanje: romb-marker, naslov, objasnjenje i opciona akcija (REQ-SW-571).
function EmptyState({ title, message, action }) {
  return (
    <div className="ui-empty">
      <span className="ui-empty-mark" aria-hidden="true" />
      <h3>{title}</h3>
      {message ? <p>{message}</p> : null}
      {action ?? null}
    </div>
  );
}

export default EmptyState;
