// Putanja izabranog čvora kao naslov kartice Naoružanje (REQ-SW-957, REQ-SW-1371): nadređeni su linkovi, izabrani je naslov.
function ArmyNodeTrail({ commandCenter, missingNode = false }) {
  return (
    <div className="ks-army-node-bar">
      <nav className="ks-army-node-trail" aria-label="Putanja jedinice">
        <ol>
          {commandCenter.breadcrumb.map(({ id, name }) => (
            <li key={id}>
              {id === commandCenter.selectedNodeId ? <h2 aria-current="location">{name}</h2>
                : <button type="button" onClick={() => commandCenter.selectNode(id)}>{name}</button>}
            </li>
          ))}
        </ol>
      </nav>
      {missingNode ? <p role="status">Tražena jedinica više nije dostupna. Prikazana je cijela vojska.</p> : null}
    </div>
  );
}

export default ArmyNodeTrail;
