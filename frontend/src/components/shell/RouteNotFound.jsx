import { useLocation, useParams } from 'react-router-dom';
import { EmptyState, GameButton } from '../ui';

// Nepoznata adresa (REQ-SW-1197). U partiji ostaje ljuska igre i nudi povratak u Središte te partije; izvan
// partije okvir menija nudi glavni meni. Adresa se ne mijenja, pa igrač vidi šta je otvorio.
function RouteNotFound() {
  const { simulationId } = useParams();
  const { pathname } = useLocation();
  const inGame = /^\d+$/.test(simulationId ?? '');
  return (
    <EmptyState
      announce
      title="Ova stranica ne postoji"
      message={inGame
        ? `Adresa „${pathname}“ ne vodi ni na jedan ekran ove partije. Partija je u redu; link je vjerovatno zastario ili pogrešno prepisan.`
        : `Adresa „${pathname}“ ne vodi ni na jedan ekran igre.`}
      action={inGame
        ? <GameButton variant="primary" to={`/simulations/${simulationId}`}>Nazad na Središte</GameButton>
        : <GameButton variant="primary" to="/">Glavni meni</GameButton>}
    />
  );
}

export default RouteNotFound;
