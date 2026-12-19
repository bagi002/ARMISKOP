import { useMemo, useState } from 'react';
import { buildSimulationAirBase } from '../api/simulationBattleRulesApi';
import { resolveAirBaseSite } from '../utils/airBaseUi';

// Izgradnja vazduhoplovne baze sa mape (REQ-SW-357): ukljuci nacin rada, klikni svoju celiju van grada,
// pa potvrdi cijenu. onAirBasesChange dobija novu listu baza i maglu rata (REQ-SW-616; nova baza siri vidokrug).
function useAirBaseBuilder({ simulationId, record, canCommand, onAirBasesChange }) {
  const [isActive, setIsActive] = useState(false);
  const [site, setSite] = useState(null);
  const [message, setMessage] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const holderByCell = useMemo(() => new Map((record.map?.landCells ?? []).map((cell, index) => [Number(cell), record.map.holders[index]])), [record.map]);
  const canBuild = record.states.some((state) => !state.isConfederation && canCommand(state.id));

  const reset = () => {
    setSite(null);
    setMessage('');
  };

  // Vraca true kada je klik potrosen na izbor lokacije.
  const handleMapClick = (target) => {
    if (!isActive) return false;
    const result = resolveAirBaseSite({ target, holderByCell, states: record.states, cities: record.cities ?? [], canCommand });
    setSite(result.site);
    setMessage(result.error);
    return true;
  };

  const confirm = async () => {
    if (!site) return;
    setIsBusy(true);
    setMessage('');
    try {
      const response = await buildSimulationAirBase(simulationId, site.stateId, site.cell);
      onAirBasesChange(response.airBases ?? [], response.fog);
      setSite(null);
      setIsActive(false);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setIsBusy(false);
    }
  };

  return {
    isActive,
    canBuild,
    site,
    message,
    isBusy,
    hint: isActive && !site ? 'Klikni ćeliju svoje države van grada za novu vazduhoplovnu bazu.' : null,
    toggle: () => {
      reset();
      setIsActive((active) => !active);
    },
    cancel: () => {
      reset();
      setIsActive(false);
    },
    handleMapClick,
    confirm
  };
}

export default useAirBaseBuilder;
