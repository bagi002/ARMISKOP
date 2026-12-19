import { buildAttackUnitPayload, cellOf } from '../../utils/mapOrderUi';

// Desni klik sa izabranim jedinicama (REQ-SW-351, REQ-SW-540): kopnene "Kreni ovdje" / "Napadni" /
// "Pridruzi se bici"; avijacija nema "Kreni ovdje" — na svom gradu ili bazi "Rebaziraj ovdje".
function MapUnitContextMenu({ menu, ownStateIds, onAction, onClose, airborneOnly = false }) {
  if (!menu) return null;
  const { target, x, y } = menu;
  const foreignUnit = target?.kind === 'unit' && !ownStateIds.has(target.unit.stateId);
  const foreignCity = target?.kind === 'city' && !ownStateIds.has(Number(target.city.stateId));
  const ownCity = target?.kind === 'city' && ownStateIds.has(Number(target.city.stateId));
  const ownAirBase = target?.kind === 'airBase' && ownStateIds.has(Number(target.airBase.stateId));
  const cell = cellOf(target);
  const items = [
    !airborneOnly && cell !== undefined
      ? { key: 'move', label: 'Kreni ovdje', hint: 'Izabrane jedinice idu na ovu celiju i tu drze poziciju.', payload: { type: 'move', targetCell: cell } }
      : null,
    !airborneOnly && foreignUnit
      ? { key: 'attack-unit', label: 'Napadni', hint: 'Izabrane jedinice idu na ovu jedinicu i prate je.', payload: buildAttackUnitPayload(target) }
      : null,
    !airborneOnly && foreignCity
      ? { key: 'attack-city', label: 'Napadni grad', hint: 'Izabrane jedinice idu na ovaj grad.', payload: { type: 'attack', targetCityId: target.city.id } }
      : null,
    target?.kind === 'battle'
      ? {
        key: 'join',
        label: airborneOnly ? 'Ukljuci u bitku' : 'Pridruzi se bici',
        hint: airborneOnly
          ? 'Avijacija ulazi u bitku odmah ako je u dometu baze.'
          : 'Izabrane jedinice idu do bitke i ulaze u nju kao pojacanje.',
        payload: { type: 'join_battle', targetBattleId: target.battle.id }
      }
      : null,
    airborneOnly && ownCity
      ? {
        key: 'rebase-city',
        label: 'Rebaziraj ovdje',
        hint: 'Izabrana avijacija prelazi u ovaj grad (bazu) na kraju poteza.',
        payload: { type: 'rebase', targetCityId: target.city.id }
      }
      : null,
    airborneOnly && ownAirBase
      ? {
        key: 'rebase-base',
        label: 'Rebaziraj ovdje',
        hint: 'Izabrana avijacija prelazi u ovu vazduhoplovnu bazu na kraju poteza.',
        payload: { type: 'rebase', targetBaseId: target.airBase.id }
      }
      : null,
    !airborneOnly && ownAirBase
      ? {
        key: 'rebase',
        label: 'Premjesti avijaciju ovdje',
        hint: 'Izabrana avijacija prelazi u ovu vazduhoplovnu bazu na kraju poteza.',
        payload: { type: 'rebase', targetBaseId: target.airBase.id }
      }
      : null
  ].filter(Boolean);
  if (!items.length) return null;

  return (
    <ul className="map-context-menu" style={{ left: x, top: y }} role="menu" onPointerDown={(event) => event.stopPropagation()}>
      {items.map((item) => (
        <li key={item.key}>
          <button type="button" role="menuitem" title={item.hint} onClick={() => { onAction(item.payload); onClose(); }}>{item.label}</button>
        </li>
      ))}
    </ul>
  );
}

export default MapUnitContextMenu;
