import { useSearchParams } from 'react-router-dom';
import WarCommandHead from './war/WarCommandHead';
import { useMultiplayer } from '../context/MultiplayerContext';
import { canActForWarSide } from '../utils/multiplayerWarUi';
import { buildWarCrumbs, buildWarHeadFacts, describeWarStatus, resolveWarMapLink } from '../utils/warScreenUi';
import { resolveWarSideColor } from '../utils/warRoomUi';
import { GameButton } from './ui';

// Zaglavlje rata u varijanti Štab (REQ-SW-590, REQ-SW-958): putanja "Ratovi i bitke › rat", strane u bojama vodećih
// država, status (aktivan, primirje do, završen) kao tekst uz boju, povratak na mapu (?from=, #456) i komande
// strane u ratu. Činjenice i gubici strana su u jednom redu umjesto dva reda pločica.
function WarDetailHeader({ simulationId, war, sides, activeBattles, completedBattles, onOpenModal }) {
  const [searchParams] = useSearchParams();
  const multiplayer = useMultiplayer();
  const isActive = war.status === 'active';
  const isPlayerInWar = canActForWarSide(war.sideA, multiplayer) || canActForWarSide(war.sideB, multiplayer);
  const mapLink = resolveWarMapLink(searchParams, simulationId);
  const colorA = resolveWarSideColor(war.sideA?.participants, 'A');
  const actions = (
    <>
      <GameButton size="small" variant="secondary" to={mapLink.to}
        title={isActive ? 'Bitke nastaju kretanjem jedinica na mapi' : undefined}>{mapLink.label}</GameButton>
      {isActive && isPlayerInWar ? (
        <>
          <GameButton size="small" variant="ghost" onClick={() => onOpenModal('participants')}>Dodaj učesnike</GameButton>
          <GameButton size="small" variant="ghost" onClick={() => onOpenModal('edit')}>Izmijeni rat</GameButton>
          <GameButton variant="primary" onClick={() => onOpenModal('peace')}>{multiplayer.usesSeats ? 'Ponudi mir' : 'Mirovni sporazum'}</GameButton>
        </>
      ) : null}
    </>
  );

  return (
    <WarCommandHead
      color={colorA}
      crumbs={buildWarCrumbs(simulationId, war, null, searchParams)}
      title={war.name}
      sides={[
        { role: 'Strana A', name: war.sideA?.name ?? war.sideAName, color: colorA },
        { role: 'Strana B', name: war.sideB?.name ?? war.sideBName, color: resolveWarSideColor(war.sideB?.participants, 'B') }
      ]}
      status={describeWarStatus(war)}
      actions={actions}
      facts={buildWarHeadFacts({ war, sides, activeBattles, completedBattles })}
    />
  );
}

export default WarDetailHeader;
