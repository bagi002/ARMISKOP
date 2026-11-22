import { Link } from 'react-router-dom';
import WarStatusBadge from './WarStatusBadge';
import DossierHeader from './dossier/DossierHeader';
import { useMultiplayer } from '../context/MultiplayerContext';
import { canActForWarSide } from '../utils/multiplayerWarUi';
import { formatWarDate, formatWarDuration } from '../utils/simulationWarsUi';
import { resolveWarSideColor } from '../utils/warRoomUi';
import { GameButton } from './ui';

function SideTag({ side, sideKey }) {
  return (
    <span className="dossier-member war-side-pill" style={{ '--side-color': resolveWarSideColor(side?.participants, sideKey) }}>
      <span className="map-legend-swatch" style={{ background: 'var(--side-color)' }} />
      {side?.name ?? `Strana ${sideKey}`}
    </span>
  );
}

// Ratna soba: dosije rata (REQ-SW-590) sa stranama u bojama vodecih drzava, cinjenicama kao StatTile i komandama.
function WarDetailHeader({ simulationId, simulation, war, onOpenModal }) {
  const multiplayer = useMultiplayer();
  const isActive = war.status === 'active';
  const isPlayerInWar = canActForWarSide(war.sideA, multiplayer) || canActForWarSide(war.sideB, multiplayer);
  // Bitke nastaju susretom jedinica na mapi (REQ-SW-353); primirje ih privremeno zaustavlja.
  const battleHint = war.activeCeasefire
    ? `Prekid vatre "${war.activeCeasefire.name}" do ${formatWarDate(war.activeCeasefire.ceasefireUntilYear, war.activeCeasefire.ceasefireUntilMonth)}`
    : 'susretom jedinica na mapi';
  const tiles = [
    { key: 'start', label: 'Pocetak', value: formatWarDate(war.startYear, war.startMonth), tone: 'neutral' },
    { key: 'duration', label: 'Trajanje', value: formatWarDuration(war.durationMonths), tone: 'neutral' },
    { key: 'leader', label: 'Vodi', value: war.leadingSideName, tone: war.leadingSide ? 'gold' : 'neutral' },
    war.status === 'completed'
      ? { key: 'end', label: 'Zavrsetak', value: formatWarDate(war.endYear, war.endMonth), hint: war.completionReasonLabel, tone: 'neutral' }
      : { key: 'battles', label: 'Nove bitke', value: war.activeCeasefire ? 'Blokirane' : 'Moguce', hint: battleHint, tone: war.activeCeasefire ? 'red' : 'green' }
  ];
  const actions = (
    <>
      <WarStatusBadge status={war.status} reason={war.completionReasonLabel} />
      {isActive && isPlayerInWar ? (
        <>
          <GameButton variant="primary" size="small" to={`/simulations/${simulationId}/map`} title="Bitke nastaju kretanjem jedinica na mapi">Mapa i jedinice</GameButton>
          <GameButton size="small" onClick={() => onOpenModal('participants')}>Dodaj ucesnike</GameButton>
          <GameButton size="small" onClick={() => onOpenModal('edit')}>Izmijeni rat</GameButton>
          <GameButton variant="danger" size="small" onClick={() => onOpenModal('peace')}>{multiplayer.usesSeats ? 'Ponudi mir' : 'Mirovni sporazum'}</GameButton>
        </>
      ) : null}
    </>
  );

  return (
    <DossierHeader
      color={resolveWarSideColor(war.sideA?.participants, 'A')}
      emblem="⚔"
      eyebrow={`${simulation?.name ?? ''} · Ratna soba · Rat #${war.id}`}
      title={war.name}
      relation={<><SideTag side={war.sideA} sideKey="A" /><span className="war-versus">VS</span><SideTag side={war.sideB} sideKey="B" /></>}
      links={<Link to={`/simulations/${simulationId}/wars`}>Ratovi i bitke</Link>}
      actions={actions}
      tiles={tiles}
    />
  );
}

export default WarDetailHeader;
