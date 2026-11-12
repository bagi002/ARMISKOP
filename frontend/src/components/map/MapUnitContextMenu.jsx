// Desni klik sa izabranim jedinicama (REQ-SW-351): "Kreni ovdje" na celiji, "Napadni" na tudjoj
// jedinici ili gradu, "Pridruzi se bici" na bitki i premjestanje avijacije u svoju vazduhoplovnu bazu.
function MapUnitContextMenu({ menu, ownStateIds, onAction, onClose }) {
  if (!menu) return null;
  const { target, x, y } = menu;
  const foreignUnit = target?.kind === 'unit' && !ownStateIds.has(target.unit.stateId);
  const foreignCity = target?.kind === 'city' && !ownStateIds.has(target.city.stateId);
  const cell = target?.cell ?? target?.city?.cell ?? target?.unit?.cell;
  const items = [
    cell !== undefined ? { key: 'move', label: 'Kreni ovdje', hint: 'Izabrane jedinice idu na ovu celiju i tu drze poziciju.', payload: { type: 'move', targetCell: cell } } : null,
    foreignUnit ? { key: 'attack-unit', label: 'Napadni', hint: 'Izabrane jedinice idu na ovu jedinicu i prate je.', payload: { type: 'attack', targetGroupId: target.unitId } } : null,
    foreignCity ? { key: 'attack-city', label: 'Napadni grad', hint: 'Izabrane jedinice idu na ovaj grad.', payload: { type: 'attack', targetCityId: target.city.id } } : null,
    target?.kind === 'battle' ? { key: 'join', label: 'Pridruzi se bici', hint: 'Izabrane jedinice idu do bitke i ulaze u nju kao pojacanje.', payload: { type: 'join_battle', targetBattleId: target.battle.id } } : null,
    target?.kind === 'airBase' && ownStateIds.has(target.airBase.stateId)
      ? { key: 'rebase', label: 'Premjesti avijaciju ovdje', hint: 'Izabrana avijacija prelazi u ovu vazduhoplovnu bazu na kraju poteza.', payload: { type: 'rebase', targetBaseId: target.airBase.id } }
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
