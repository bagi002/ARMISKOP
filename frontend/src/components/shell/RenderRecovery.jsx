import { useLocation } from 'react-router-dom';
import { ErrorState, GameButton } from '../ui';
import RenderErrorBoundary from './RenderErrorBoundary';

const REPORT_HINT = 'Ako se ponavlja, prijavi grešku kroz Esc → Podrška.';

// Sadržaj ekrana partije (REQ-SW-1206): HUD, komandna traka i meni pauze ostaju, a ekran nudi ponovni pokušaj i
// Središte. Prelazak na drugi ekran sam sklanja grešku.
function GameContentBoundary({ simulationId, children }) {
  const { pathname, search } = useLocation();
  return (
    <RenderErrorBoundary
      resetKey={`${pathname}${search}`}
      fallback={({ retry }) => (
        <ErrorState
          title="Ovaj ekran se nije prikazao"
          message={`Došlo je do greške u prikazu. Stanje partije čuva server, pa ga greška prikaza ne mijenja. Pokušaj ponovo, izaberi drugi ekran u komandnoj traci ili se vrati u Središte. ${REPORT_HINT}`}
          onRetry={retry}
          action={<GameButton variant="primary" to={`/simulations/${simulationId}`}>Nazad na Središte</GameButton>}
        />
      )}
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
      fallback={({ retry }) => (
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
      )}
    >
      {children}
    </RenderErrorBoundary>
  );
}

export { AppCrashBoundary, GameContentBoundary };
