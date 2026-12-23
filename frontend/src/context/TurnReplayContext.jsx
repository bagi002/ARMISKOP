import { createContext, useContext } from 'react';

// Prikaz poteza na mapi (REQ-SW-1378): novine čekaju dok je isHolding, a mapa nudi „Ponovi potez“ kroz replay().
// Van ljuske partije vrijednost je null, pa se ništa ne zadržava i dugme ne postoji.
const TurnReplayContext = createContext(null);

const TurnReplayProvider = TurnReplayContext.Provider;

function useTurnReplayControls() {
  return useContext(TurnReplayContext);
}

export { TurnReplayProvider, useTurnReplayControls };
