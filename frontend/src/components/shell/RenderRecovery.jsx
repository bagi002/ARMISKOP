import { useLocation } from 'react-router-dom';
import { isChunkLoadError } from '../../utils/chunkLoadError';
import { ErrorState, GameButton } from '../ui';
import RenderErrorBoundary from './RenderErrorBoundary';

const REPORT_HINT = 'Ako se ponavlja, prijavi grešku kroz Esc → Podrška.';
const CHUNK_MESSAGE = 'Dio ovog ekrana nije stigao (npr. poslije nove verzije igre ili prekida veze). Učitaj stranicu ponovo da preuzmeš aktuelnu verziju.';
const reloadPage = () => globalThis.location?.reload?.();

// Sadržaj ekrana partije (REQ-SW-1206, REQ-SW-1404): HUD, komandna traka i meni pauze ostaju, a ekran nudi ponovni
// pokušaj, ponovno učitavanje kod nove verzije i Središte. Prelazak na drugi ekran sam sklanja grešku.
function GameContentBoundary({ simulationId, children }) {
  const { pathname, search } = useLocation();
  return (
    <RenderErrorBoundary
      resetKey={`${pathname}${search}`}
      fallback={({ error, retry }) => {
        if (isChunkLoadError(error)) {
          return (
            <ErrorState
              title="Dio ekrana nije učitan"
              message={CHUNK_MESSAGE}
              action={<GameButton variant="primary" onClick={reloadPage}>Učitaj ponovo</GameButton>}
            />
          );
        }
        return (
          <ErrorState
            title="Ovaj ekran se nije prikazao"
            message={`Došlo je do greške u prikazu. Stanje partije čuva server, pa ga greška prikaza ne mijenja. Pokušaj ponovo, izaberi drugi ekran u komandnoj traci ili se vrati u Središte. ${REPORT_HINT}`}
            onRetry={retry}
            action={<GameButton variant="primary" to={`/simulations/${simulationId}`}>Nazad na Središte</GameButton>}
          />
        );
      }}
    >
      {children}
    </RenderErrorBoundary>
  );
}

// Posljednja granica oko cijele aplikacije (izvan rutera): greška izvan partije ili u samoj ljusci.
// Izlaz je običan link, jer ruter možda nije dostupan.
function AppCrashBoundary({ children }) {
  return (
    <RenderErrorBoundary
      fallback={({ error, retry }) => {
        if (isChunkLoadError(error)) {
          return (
            <div className="gs-menu-page">
              <main className="gs-menu-page-content">
                <ErrorState
                  title="Dio igre nije učitan"
                  message={CHUNK_MESSAGE}
                  action={<button type="button" className="ui-button variant-primary" onClick={reloadPage}>Učitaj ponovo</button>}
                />
              </main>
            </div>
          );
        }
        return (
          <div className="gs-menu-page">
            <main className="gs-menu-page-content">
              <ErrorState
                title="Prikaz igre nije uspio"
                message="Došlo je do greške u prikazu. Sačuvane partije i mape čuva server, pa ih greška prikaza ne mijenja."
                onRetry={retry}
                action={<a className="ui-button variant-primary" href="/">Glavni meni</a>}
              />
            </main>
          </div>
        );
      }}
    >
      {children}
    </RenderErrorBoundary>
  );
}

export { AppCrashBoundary, GameContentBoundary };
