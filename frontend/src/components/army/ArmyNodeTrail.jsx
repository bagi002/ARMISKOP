import { useLayoutEffect, useRef } from 'react';

function ArmyNodeTrail({ commandCenter, missingNode, lead = null, children }) {
  const trail = useRef(null);
  useLayoutEffect(() => {
    if (trail.current) trail.current.scrollLeft = trail.current.scrollWidth;
  }, [commandCenter.selectedNodeId]);
  return (
    <div className="ks-army-node-bar">
      {lead}
      <nav ref={trail} className="ks-army-node-trail" aria-label="Putanja jedinice">
        <ol>
          {commandCenter.breadcrumb.map(({ id, name }) => (
            <li key={id}>
              {id === commandCenter.selectedNodeId ? <span aria-current="location">{name}</span>
                : <button type="button" onClick={() => commandCenter.selectNode(id)}>{name}</button>}
            </li>
          ))}
        </ol>
      </nav>
      {children}
      {missingNode ? <p role="status">Tražena jedinica više nije dostupna. Prikazana je cijela vojska.</p> : null}
    </div>
  );
}

export default ArmyNodeTrail;
