import { useState } from 'react';
import { EmptyState, GameButton, GamePanel, GameTabs, ViewState } from '..';

const VIEWS = [
  { key: 'loading', label: 'Učitavanje', props: { isLoading: true } },
  { key: 'error', label: 'Greška', props: { error: 'Server nije odgovorio. Provjeri vezu i pokušaj ponovo.' } },
  { key: 'retrying', label: 'Ponovni pokušaj', props: { error: 'Server nije odgovorio.', isLoading: true } },
  { key: 'stale', label: 'Greška osvježavanja', props: { hasData: true, error: 'Prikazani su podaci iz prošlog poteza.' } },
  { key: 'empty', label: 'Prazno', props: { hasData: true, isEmpty: true } },
  { key: 'ready', label: 'Sadržaj', props: { hasData: true } }
];

// Pregled komponenti: ViewState u svim stanjima i prazno stanje sa radnjom (REQ-SW-952, samo dev).
function ShowcaseStates() {
  const [view, setView] = useState('loading');
  const active = VIEWS.find((entry) => entry.key === view);
  return (
    <GamePanel eyebrow="ViewState · LoadingState · ErrorState · EmptyState" title="Stanja prikaza">
      <GameTabs asFilter tabs={VIEWS} activeKey={view} onChange={setView} label="Stanje prikaza" />
      <ViewState
        {...active.props}
        loadingMessage="Učitavanje depeša..."
        errorTitle="Depeše nisu učitane"
        onRetry={() => setView('ready')}
        empty={{ title: 'Nema depeša', message: 'Kada druga država nešto predloži, depeša stiže ovdje.' }}
      >
        <p>Depeša: vlada države Beta nudi primirje.</p>
      </ViewState>
      <EmptyState title="Nema sačuvanih partija" message="Prazno stanje nudi sljedeći korak." action={<GameButton variant="primary">Nova igra</GameButton>} />
    </GamePanel>
  );
}

export default ShowcaseStates;
