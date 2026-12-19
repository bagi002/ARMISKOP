import { createContext, useContext } from 'react';

// Stil modula (REQ-SW-1284): null je postojeći Atlas/Štab, a "komanda" Komandni sto. Kontekst prolazi i kroz
// portale, pa dijalog otvoren iz modula sam dobija isti data-ui-style, a ostatak igre ostaje netaknut.
const UiStyleContext = createContext(null);

function UiStyleProvider({ value, children }) {
  return <UiStyleContext.Provider value={value ?? null}>{children}</UiStyleContext.Provider>;
}

function useUiStyle() {
  return useContext(UiStyleContext);
}

export { UiStyleProvider, useUiStyle };
