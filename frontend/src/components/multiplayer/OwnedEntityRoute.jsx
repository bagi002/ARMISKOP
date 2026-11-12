import { Link, useParams } from 'react-router-dom';
import { useMultiplayer } from '../../context/MultiplayerContext';

function AccessDenied({ simulationId, backPath, backLabel }) {
  return (
    <section className="panel-card multiplayer-access-denied">
      <h1>Ovim upravlja drugi igrac</h1>
      <p className="muted-text">U multiplayer simulaciji otvaras samo svoje drzave, vojske i gradove. Tudje podatke vidis u tabelama i statistici.</p>
      <Link to={`/simulations/${simulationId}${backPath}`} className="button secondary">{backLabel}</Link>
    </section>
  );
}

// Vojska i grad se dodatno proveravaju na backendu jer mogu promeniti drzavu tokom igre.
function OwnedEntityRoute({ kind, children }) {
  const params = useParams();
  const multiplayer = useMultiplayer();
  if (!multiplayer.isMultiplayer) return children;
  if (kind === 'state' && !multiplayer.ownsState(params.stateId)) {
    return <AccessDenied simulationId={params.simulationId} backPath="/states" backLabel="Nazad na drzave" />;
  }
  return children;
}

export default OwnedEntityRoute;
