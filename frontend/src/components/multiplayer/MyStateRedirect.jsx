import { Navigate, useParams } from 'react-router-dom';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { ownedStatePath } from '../../utils/playerStateUi';
import LoadingState from '../ui/LoadingState';

// Stara adresa /my-state (REQ-SW-613): "Moja drzava" je sada stranica igraceve drzave, pa se samo preusmjerava.
function MyStateRedirect() {
  const { simulationId } = useParams();
  const multiplayer = useMultiplayer();
  if (multiplayer.isLoading) return <LoadingState message="Ucitavanje drzave..." />;
  return <Navigate to={ownedStatePath(simulationId, multiplayer.ownedStates)} replace />;
}

export default MyStateRedirect;
