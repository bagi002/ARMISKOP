import { resolveDefaultPersonnel } from '../../../shared/weapons/unitFormationPolicy.js';
import { withReturnPath } from './cityReturnPath.js';

// Mobilizacija sa panela grada na mapi (Issue #659, REQ-SW-1280, REQ-SW-1281).
const MAP_MOBILIZE_UNIT_TYPE = 'infantry';

function listCommandedArmies(armies, ownsArmy) {
  return (armies ?? []).filter((army) => ownsArmy(army.id));
}

function armyAllowsCity(armyDetail, cityId) {
  return (armyDetail?.baseCityOptions ?? []).some((city) => Number(city.id) === Number(cityId));
}

function buildMapMobilizePayload(cityId) {
  return {
    type: 'unit',
    name: '',
    nameIsAuto: true,
    parentGroupId: null,
    unitType: MAP_MOBILIZE_UNIT_TYPE,
    personnel: resolveDefaultPersonnel(MAP_MOBILIZE_UNIT_TYPE),
    cityId: Number(cityId)
  };
}

function armyMobilizeHref(simulationId, armyId, cityId, returnTo = null) {
  const params = new URLSearchParams({ view: 'structure', cityId: String(cityId) });
  return withReturnPath(`/simulations/${simulationId}/armies/${armyId}?${params}`, returnTo);
}

function describeMobilizeBlock({ commandedCount, eligibleCount, cityOwned }) {
  if (!cityOwned) return '';
  if (!commandedCount) return 'Nema vojske u kojoj možeš mobilisati bataljon.';
  if (!eligibleCount) return 'Ovaj grad nije dostupan za mobilizaciju (okupacija ili tuđa kontrola).';
  return '';
}

export {
  MAP_MOBILIZE_UNIT_TYPE,
  armyAllowsCity,
  armyMobilizeHref,
  buildMapMobilizePayload,
  describeMobilizeBlock,
  listCommandedArmies
};
