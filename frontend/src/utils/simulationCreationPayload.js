import { applyCreationColors } from './simulationCreationMapUi';
import { resolveCityCellsForSubmit, resolveCityNamesForSubmit } from './simulationCreationCitiesUi';

// Zahtjev za kreiranje simulacije: drzave sa bojama, raspored mape, gradovi i detalji mape (REQ-SW-343).
function buildCreationPayload({ simulationName, startYear, multiplayer, statesForSubmit, editor, cityPlans, cityMarkers, decorSettings }) {
  return {
    name: simulationName,
    startYear,
    ...multiplayer.buildPayload(),
    states: applyCreationColors(statesForSubmit, editor.state.colors),
    map: {
      seed: editor.state.seed,
      anchors: editor.state.anchors,
      cityNames: resolveCityNamesForSubmit(cityPlans),
      cityCells: resolveCityCellsForSubmit(cityMarkers),
      decor: decorSettings
    }
  };
}

export { buildCreationPayload };
