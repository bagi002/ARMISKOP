import { GameButton } from '../../ui';

// Sredina stola (REQ-SW-1421): odluke koje čekaju, ili uputstvo dok traje zamjena ministara.
function CabinetTableCentre({ decisions, reshuffle, filled, total, managed, onOpen, sectionRef }) {
  if (reshuffle.active) {
    return (
      <section className="ks-table-centre" aria-label="Zamjena ministara">
        <h4>Klikni ministra kojeg mijenjaš</h4>
        <p role="status">Izabrano: {reshuffle.entries.length} (najmanje {reshuffle.minimum})</p>
        <p className="ks-tone-quiet">Potvrda je ispod stola.</p>
      </section>
    );
  }
  return (
    <section className="ks-table-centre" ref={sectionRef} tabIndex={-1} aria-label="Odluke na čekanju">
      {decisions.length ? (
        <>
          <h4>Odluke koje čekaju: {decisions.length}</h4>
          <ul className="ks-scroll">
            {decisions.map((decision) => (
              <li key={decision.id}>
                <GameButton onClick={() => onOpen(decision.post)}>
                  <strong>{decision.title}</strong>
                  <small>{decision.from} · <span className={decision.urgent ? 'ks-tone-bad' : undefined}>{decision.deadline}</span></small>
                </GameButton>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <>
          <h4>Nijedna odluka ne čeka</h4>
          <p>{filled} od {total} mjesta popunjeno</p>
          <p className="ks-tone-quiet">{managed} od {total} resora radi po smjernicama</p>
        </>
      )}
    </section>
  );
}

export default CabinetTableCentre;
