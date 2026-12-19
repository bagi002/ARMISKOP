// Zaglavlje panela Sredista: naslov, kratak podatak uz njega i put na puni ekran desno.
function PanelHead({ title, note, action }) {
  return (
    <header className="hq-panel-head">
      <h2 className="ui-title">{title}</h2>
      {note ? <span className="hq-panel-note">{note}</span> : null}
      {action ?? null}
    </header>
  );
}

export default PanelHead;
