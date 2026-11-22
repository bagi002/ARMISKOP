import { Link } from 'react-router-dom';
import BattleRenameForm from '../BattleRenameForm';
import DossierHeader from '../dossier/DossierHeader';
import WarStatusBadge from '../WarStatusBadge';
import BattleSideSwatch from './BattleSideSwatch';

function SidePill({ role, name, territorial, color }) {
  return (
    <span className={`br-side-pill is-${role}`}>
      <BattleSideSwatch color={color} />
      <small>{role === 'attacker' ? 'Napad' : 'Odbrana'}</small>
      <strong>{name}</strong>
      {territorial ? <em>teritorija: {territorial}</em> : null}
    </span>
  );
}

// Zaglavlje ratne sobe bitke (REQ-SW-627): napadac i branilac u bojama drzava jedan naspram drugog,
// status, runde (opis posljednje runde kao u ratnom hubu), teritorija u igri i pocetak.
function BattleRoomHeader({ simulation, war, battle, colors, tiles, canRename, isBusy, onRename }) {
  return (
    <DossierHeader
      color={colors.attacker}
      emblem="⚔"
      eyebrow={`${simulation?.name ?? ''} · Ratna soba · ${battle.isContact ? 'Bitka susreta' : 'Bitka'} #${battle.id}`}
      title={battle.name}
      relation={(
        <>
          <SidePill role="attacker" name={battle.attackerStateName} color={colors.attacker}
            territorial={battle.attackerIsDelegated ? battle.attackerTerritorialStateName : null} />
          <span className="war-versus">VS</span>
          <SidePill role="defender" name={battle.defenderStateName} color={colors.defender}
            territorial={battle.defenderIsDelegated ? battle.defenderTerritorialStateName : null} />
        </>
      )}
      links={(
        <>
          <Link to={`/simulations/${simulation.id}/wars`}>Ratovi i bitke</Link>
          <Link to={`/simulations/${simulation.id}/wars/${war.id}`}>{war.name}</Link>
        </>
      )}
      actions={(
        <>
          <WarStatusBadge status={battle.status} activeLabel="U toku" completedLabel="Zavrsena" reason={battle.completionReasonLabel} />
          {canRename && onRename ? <BattleRenameForm battle={battle} isBusy={isBusy} onRename={onRename} /> : null}
        </>
      )}
      tiles={tiles}
    />
  );
}

export default BattleRoomHeader;
