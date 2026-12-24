import { createContext, useContext } from 'react';

// Zajedničko za sve blokove lista: partija, izlazak na vezu, skok na stranu i brojevi strana poslije preloma.
const PaperContext = createContext({
  simulationId: null, subjects: null, ownsState: () => false, onNavigate: undefined, goToPage: () => {}, layout: null,
  places: { storyPages: new Map(), continuationPages: new Map(), sectionPages: new Map(), ownPages: [] }
});

function usePaper() {
  return useContext(PaperContext);
}

export { PaperContext, usePaper };
