// Jednako zaglavlje svakog UN taba: oznaka, naslov i opis (REQ-SW-208).
function UnWorkspaceHead({ eyebrow, title, description, children }) {
  return (
    <header className="un-workspace-head">
      <div>
        <span className="un-eyebrow">{eyebrow}</span>
        <h2>{title}</h2>
        {description ? <p>{description}</p> : null}
      </div>
      {children ? <div className="un-workspace-head-aside">{children}</div> : null}
    </header>
  );
}

export default UnWorkspaceHead;
