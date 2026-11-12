import { useState } from 'react';
import {
  MAX_PLAYERS,
  MIN_PLAYERS,
  buildMultiplayerPayload,
  createInitialPlayers,
  createPlayerDraft,
  remapStatePlayers,
  validateMultiplayerCreation
} from '../utils/multiplayerCreationUi';

function useMultiplayerCreation(setStates) {
  const [mode, setMode] = useState('single');
  const [players, setPlayers] = useState(createInitialPlayers);

  const addPlayer = () => setPlayers((previous) => (previous.length >= MAX_PLAYERS ? previous : [...previous, createPlayerDraft(previous.length)]));
  const renamePlayer = (index, name) => setPlayers((previous) => previous.map((player, current) => (current === index ? { ...player, name } : player)));
  const removePlayer = (index) => {
    if (players.length <= MIN_PLAYERS) return;
    setPlayers((previous) => previous.filter((_player, current) => current !== index));
    setStates((previous) => remapStatePlayers(previous, index));
  };

  return {
    mode,
    players,
    setMode,
    addPlayer,
    renamePlayer,
    removePlayer,
    validate: (statesForSubmit) => validateMultiplayerCreation(mode, players, statesForSubmit),
    buildPayload: () => buildMultiplayerPayload(mode, players)
  };
}

export default useMultiplayerCreation;
