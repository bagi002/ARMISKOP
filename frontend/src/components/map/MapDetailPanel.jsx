// Okvir desnog detalja mape (REQ-SW-955): isto zaglavlje, sadrzaj i zatvaranje za drzavu, grad, jedinicu i bazu.
// `military` daje tokene Staba samo ovom panelu, dok osnovna mapa ostaje u Atlasu.
function MapDetailPanel({ panelRef, label, eyebrow, title, mark = null, military = false, className = '', onClose, children }) {
  return (
    <aside ref={panelRef} tabIndex={-1} className={`map-detail ui-panel ${className}`.trim()} aria-label={label}
      data-ui-variant={military ? 'stab' : undefined}>
      <header className="map-float-head">
        {mark}
        <div>
          <h3 className="ui-title">{title}</h3>
          {eyebrow ? <span className="map-float-kind">{eyebrow}</span> : null}
        </div>
        <button type="button" className="ui-modal-close" onClick={onClose} aria-label="Zatvori">Esc</button>
      </header>
      {children}
    </aside>
  );
}

export default MapDetailPanel;
