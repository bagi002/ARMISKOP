// Prazno stanje: romb-marker, naslov, objasnjenje i opciona akcija (REQ-SW-571).
// `announce` (REQ-SW-952): prazan rezultat pretrage ili filtera se najavljuje citacu ekrana.
function EmptyState({ title, message, action, announce = false }) {
  return (
    <div className="ui-empty" role={announce ? 'status' : undefined}>
      <span className="ui-empty-mark" aria-hidden="true" />
      <h3>{title}</h3>
      {message ? <p>{message}</p> : null}
      {action ?? null}
    </div>
  );
}

export default EmptyState;
