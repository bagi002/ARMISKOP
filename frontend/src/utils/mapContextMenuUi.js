import { buildAttackUnitPayload, cellOf } from './mapOrderUi.js';

// Napad na uočenu gerilu (REQ-SW-1172): bitka u ratu, okršaj za državu na čijoj teritoriji gerila djeluje.
const GUERRILLA_ATTACK_HINT = 'Izabrane jedinice prate uočenu gerilu dok je vide; u ratu ishod je bitka, inače okršaj na istoj ćeliji.';

// Stavke desnog klika sa izabranim jedinicama (REQ-SW-351, REQ-SW-540). Prazan spisak znaci da se meni ne otvara,
// pa Esc nema nevidljiv sloj koji bi potrosio (REQ-SW-955). hasAir: izbor sadrzi avijaciju; mjesovita formacija
// uz kopnene stavke na svom gradu ili bazi dobija "Rebaziraj avijaciju ovdje" (REQ-SW-1001).
function buildContextMenuItems({ target, ownStateIds, airborneOnly = false, hasAir = airborneOnly }) {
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
      ? {
        key: 'attack-unit',
        label: target.unit.isGuerrilla ? 'Napadni gerilu' : 'Napadni',
        hint: target.unit.isGuerrilla ? GUERRILLA_ATTACK_HINT : 'Izabrane jedinice idu na ovu jedinicu i prate je.',
        payload: buildAttackUnitPayload(target)
      }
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
    !airborneOnly && hasAir && ownCity
      ? {
        key: 'rebase-air-city',
        label: 'Rebaziraj avijaciju ovdje',
        hint: 'Avijacija izabranih formacija prelazi u ovaj grad (bazu) na kraju poteza; kopnene jedinice ostaju na svom naređenju.',
        payload: { type: 'rebase', targetCityId: target.city.id }
      }
      : null,
    !airborneOnly && hasAir && ownAirBase
      ? {
        key: 'rebase',
        label: 'Rebaziraj avijaciju ovdje',
        hint: 'Avijacija izabranih formacija prelazi u ovu vazduhoplovnu bazu na kraju poteza; kopnene jedinice ostaju na svom naređenju.',
        payload: { type: 'rebase', targetBaseId: target.airBase.id }
      }
      : null
  ].filter(Boolean);
}

// "Svoje" države za kontekstni meni mape: vlastite države, države komandovanih jedinica (saveznik, REQ-SW-937)
// i sve članice tih konfederacija (REQ-SW-1341, Issue #843 — usklađeno sa resolveOwnStates na serveru).
function resolveMenuStateIds({ states = [], ownStateIds = [], commandable = [] }) {
  const result = new Set();
  for (const id of ownStateIds) result.add(Number(id));
  for (const node of commandable) result.add(Number(node.stateId));
  for (const state of states) {
    if (state.confederationId !== null && state.confederationId !== undefined && result.has(Number(state.confederationId))) {
      result.add(Number(state.id));
    }
  }
  return result;
}

export { buildContextMenuItems, resolveMenuStateIds };
