import { buildAttackUnitPayload, cellOf } from './mapOrderUi.js';

// Stavke desnog klika sa izabranim jedinicama (REQ-SW-351, REQ-SW-540). Prazan spisak znaci da se meni ne otvara,
// pa Esc nema nevidljiv sloj koji bi potrosio (REQ-SW-955).
function buildContextMenuItems({ target, ownStateIds, airborneOnly = false }) {
  const foreignUnit = target?.kind === 'unit' && !ownStateIds.has(target.unit.stateId);
  const foreignCity = target?.kind === 'city' && !ownStateIds.has(Number(target.city.stateId));
  const ownCity = target?.kind === 'city' && ownStateIds.has(Number(target.city.stateId));
  const ownAirBase = target?.kind === 'airBase' && ownStateIds.has(Number(target.airBase.stateId));
  const cell = cellOf(target);
  return [
    !airborneOnly && cell !== undefined
      ? { key: 'move', label: 'Kreni ovdje', hint: 'Izabrane jedinice idu na ovu ćeliju i tu drže poziciju.', payload: { type: 'move', targetCell: cell } }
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
        label: airborneOnly ? 'Uključi u bitku' : 'Pridruži se bici',
        hint: airborneOnly
          ? 'Avijacija ulazi u bitku odmah ako je u dometu baze.'
          : 'Izabrane jedinice idu do bitke i ulaze u nju kao pojačanje.',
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
}

export { buildContextMenuItems };
