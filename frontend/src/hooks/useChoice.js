import { useSyncExternalStore } from 'react';

// Trenutna vrijednost izbora iz screenPreferences.js; svi prikazi se osvježe čim se promijeni.
function useChoice(choice) {
  return useSyncExternalStore(choice.subscribe, choice.get, choice.get);
}

export default useChoice;
