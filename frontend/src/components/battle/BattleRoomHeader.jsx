import { useSearchParams } from 'react-router-dom';
import BattleRenameForm from '../BattleRenameForm';
import WarCommandHead from '../war/WarCommandHead';
import { buildWarCrumbs, describeBattleStatus, resolveWarMapLink } from '../../utils/warScreenUi';
import { GameButton } from '../ui';

// Zaglavlje bitke u varijanti Štab (REQ-SW-627, REQ-SW-958): putanja "Ratovi i bitke › rat › bitka", napadač i
// branilac u bojama država, status kao tekst uz boju, povratak na mapu (?from=, #456) ili "Otvori mapu",
// promjena imena i činjenice (runde, teritorija u igri, početak) u jednom redu.
function BattleRoomHeader({ simulation, war, battle, colors, tiles, canRename, isBusy, onRename, desk = false, tabs = null }) {
  const [searchParams] = useSearchParams();
  const mapLink = resolveWarMapLink(searchParams, simulation.id);
  const territorial = (isDelegated, name) => (isDelegated ? `teritorija: ${name}` : null);

  return (
    <WarCommandHead
      tabs={tabs}
      color={colors.attacker}
      crumbs={buildWarCrumbs(simulation.id, war, battle, searchParams, desk)}
      title={battle.name}
      sides={[
        { role: 'Napad', name: battle.attackerStateName, color: colors.attacker, note: territorial(battle.attackerIsDelegated, battle.attackerTerritorialStateName) },
        { role: 'Odbrana', name: battle.defenderStateName, color: colors.defender, note: territorial(battle.defenderIsDelegated, battle.defenderTerritorialStateName) }
      ]}
      status={{ ...describeBattleStatus(battle), label: `${battle.isContact ? 'Bitka susreta' : 'Bitka'} · ${describeBattleStatus(battle).label}` }}
      actions={(
        <>
          {canRename && onRename ? <BattleRenameForm battle={battle} isBusy={isBusy} onRename={onRename} /> : null}
          <GameButton size="small" variant="secondary" to={mapLink.to}>{mapLink.label}</GameButton>
        </>
      )}
      facts={tiles.filter((tile) => tile.key !== 'status').map((tile) => ({ key: tile.key, label: tile.label, value: tile.value, hint: tile.hint || null }))}
    />
  );
}

export default BattleRoomHeader;
