import { createContext, useContext } from 'react';

// Izvještaj poteza (REQ-SW-1383). isBlocking: dosije odluke i pošta čekaju da se izvještaj zatvori; isMomentHolding: Hronika čeka
// veliki trenutak (REQ-SW-1439); coveredTurn: potez čije
// zahtjeve izvještaj već nudi, pa se ne otvaraju sami; open(): ponovo otvara izvještaj; record i reload(): isti podaci
// za „Šta se promijenilo kod mene“ na Središtu (REQ-SW-1423). U GM partiji i van ljuske je null.
const TurnReportContext = createContext(null);

const TurnReportProvider = TurnReportContext.Provider;

function useTurnReportControls() {
  return useContext(TurnReportContext);
}

export { TurnReportProvider, useTurnReportControls };
