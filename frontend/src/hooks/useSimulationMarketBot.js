import { useState } from 'react';
import { refreshSimulationMarketBot, updateSimulationMarketBot } from '../api/simulationsApi';

function useSimulationMarketBot(simulationId, simulation, setSimulation) {
  const [isUpdatingMarketBot, setIsUpdatingMarketBot] = useState(false);
  const [isRefreshingMarketBot, setIsRefreshingMarketBot] = useState(false);
  const [marketBotError, setMarketBotError] = useState('');
  const [marketBotMessage, setMarketBotMessage] = useState('');

  const handleMarketBotToggle = async () => {
    const nextIsEnabled = !Boolean(simulation?.marketBot?.isEnabled);

    try {
      setIsUpdatingMarketBot(true);
      setMarketBotError('');
      setMarketBotMessage('');
      const response = await updateSimulationMarketBot(simulationId, nextIsEnabled);
      setSimulation(response);
      setMarketBotMessage(
        nextIsEnabled
          ? 'AI market bot je ukljucen i pokrenuce se pri sledecem potezu.'
          : 'AI market bot je iskljucen.'
      );
    } catch (updateError) {
      setMarketBotError(updateError.message);
    } finally {
      setIsUpdatingMarketBot(false);
    }
  };

  const handleMarketBotRefresh = async () => {
    const isConfirmed = window.confirm(
      'AI bot ce povuci svoja kataloska izdanja i ponovo ih izdati sa rebalansiranim parametrima '
        + 'u najnovijoj dostupnoj verziji. Rucne i naucene stavke ostaju nepromenjene. Nastaviti?'
    );

    if (!isConfirmed) {
      return;
    }

    try {
      setIsRefreshingMarketBot(true);
      setMarketBotError('');
      setMarketBotMessage('');
      const response = await refreshSimulationMarketBot(simulationId);
      setSimulation(response);
      setMarketBotMessage(
        `Ponuda je rebalansirana: dodato ${Number(response?.marketBot?.lastAddedCount ?? 0)}, `
          + `povuceno ${Number(response?.marketBot?.lastWithdrawnCount ?? 0)} stavki.`
      );
    } catch (refreshError) {
      setMarketBotError(refreshError.message);
    } finally {
      setIsRefreshingMarketBot(false);
    }
  };

  return {
    handleMarketBotRefresh,
    handleMarketBotToggle,
    isRefreshingMarketBot,
    isUpdatingMarketBot,
    marketBotError,
    marketBotMessage
  };
}

export default useSimulationMarketBot;
