import { useParams } from 'react-router-dom';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { EmptyState, GamePanel, GameButton } from '../ui';

// Tudja vojska (REQ-SW-573 / REQ-SW-580): jasno objasnjenje umjesto prazne stranice.
// Tudja drzava vise nije blokada — otvara diplomatski pregled (REQ-SW-615).
function AccessDenied({ simulationId, backPath, backLabel, title = 'Tudja drzava' }) {
  return (
    <GamePanel className="multiplayer-access-denied">
      <EmptyState
        title={title}
        message="U ovoj partiji otvaras samo svoje vojske i gradove. Tudje drzave vidis kao diplomatski pregled; vojske u tabelama."
        action={<GameButton to={`/simulations/${simulationId}${backPath}`}>{backLabel}</GameButton>}
      />
    </GamePanel>
  );
}

// Vojska i grad se dodatno proveravaju na backendu jer mogu promeniti drzavu tokom igre.
function OwnedEntityRoute({ kind, children }) {
  const params = useParams();
  const multiplayer = useMultiplayer();
  if (!multiplayer.usesSeats) return children;
  // Drzava: svoja = puna stranica, tudja = DiplomaticStateView u SimulationStateEntry (REQ-SW-615).
  if (kind === 'army' && multiplayer.isForeignArmy?.(params.armyId)) {
    return <AccessDenied simulationId={params.simulationId} backPath="/armies" backLabel="Nazad na vojske" title="Tudja vojska" />;
  }
  return children;
}

export default OwnedEntityRoute;
