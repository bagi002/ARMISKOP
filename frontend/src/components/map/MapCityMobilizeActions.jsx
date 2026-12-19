import { useMultiplayer } from '../../context/MultiplayerContext';
import useMapCityMobilize from '../../hooks/useMapCityMobilize';
import { armyMobilizeHref } from '../../utils/mapMobilizeUi';
import { FormField, GameButton } from '../ui';

// Panel svog grada: mobilizacija bataljona u tom gradu, ne samo u glavnom (Issue #659, REQ-SW-1280).
function MapCityMobilizeActions({ simulationId, city, cityOwned, returnTo = null, onMobilized }) {
  const { ownsArmy } = useMultiplayer();
  const mobilize = useMapCityMobilize({
    simulationId, cityId: city?.id, cityOwned, ownsArmy, onMobilized
  });
  if (!cityOwned || !city || !simulationId) return null;

  return (
    <div className="map-city-mobilize">
      {mobilize.armies.length > 1 ? (
        <FormField label="Vojska">
          <select value={mobilize.armyId} disabled={mobilize.isSaving} onChange={(event) => mobilize.setArmyId(event.target.value)}>
            {mobilize.armies.map((army) => <option key={army.id} value={army.id}>{army.name}</option>)}
          </select>
        </FormField>
      ) : null}
      <GameButton variant="primary" size="small" busy={mobilize.isSaving} disabled={mobilize.isLoading || !mobilize.selectedArmy}
        onClick={mobilize.mobilize}>
        Mobiliši pješadijski bataljon
      </GameButton>
      {mobilize.selectedArmy ? (
        <GameButton variant="ghost" size="small" to={armyMobilizeHref(simulationId, mobilize.selectedArmy.id, city.id, returnTo)}>
          Napredna mobilizacija
        </GameButton>
      ) : null}
      {mobilize.notice ? <p className="map-float-note" role="status">{mobilize.notice}</p> : null}
      {mobilize.error ? <p className="map-float-note" role="alert">{mobilize.error}</p> : null}
    </div>
  );
}

export default MapCityMobilizeActions;
