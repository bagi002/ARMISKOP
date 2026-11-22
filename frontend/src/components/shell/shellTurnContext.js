import { createContext, useContext } from 'react';

// Povratni poziv poslije poteza iz ljuske (REQ-SW-584): dugme za potez na Stabu koristi isti put kao HUD.
const ShellTurnContext = createContext(null);

function useShellTurnAdvanced() {
  return useContext(ShellTurnContext);
}

export { ShellTurnContext, useShellTurnAdvanced };
