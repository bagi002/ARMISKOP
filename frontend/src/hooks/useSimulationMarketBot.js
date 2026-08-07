import { useState } from 'react';
import { updateSimulationMarketBot } from '../api/simulationsApi';

function useSimulationMarketBot(simulationId, simulation, setSimulation) {
  const [isUpdatingMarketBot, setIsUpdatingMarketBot] = useState(false);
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

  return {
    handleMarketBotToggle,
    isUpdatingMarketBot,
    marketBotError,
    marketBotMessage
  };
}

export default useSimulationMarketBot;
