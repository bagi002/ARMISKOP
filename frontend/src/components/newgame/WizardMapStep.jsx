import { useCallback, useEffect, useMemo } from 'react';
import useMenuKeyboard from '../../hooks/useMenuKeyboard';
import useScenarioCatalog from '../../hooks/useScenarioCatalog';
import { resolveScenarioStatus } from '../../utils/libraryUi';
import LibraryList from '../home/LibraryList';
import ScenarioRow from '../home/ScenarioRow';
import { GamePanel, ViewState } from '../ui';
import WizardScenarioDetail from './WizardScenarioDetail';

const NO_MAPS = Object.freeze([]);

// Korak 2 "Scenarij" (REQ-SW-578/579, REQ-SW-961): isti raspored lista–pregled kao katalog "Scenariji"
// (REQ-SW-960). Nedostupan scenarij se može izabrati na spisku da bi se vidio razlog, ali ne vodi dalje.
// Dok se scenarij otvara (openingId, REQ-SW-1185), njegov red i pregled to kažu; spisak ostaje upotrebljiv.
function WizardMapStep({ selectedId, openingId = null, onChoose, onBack }) {
  const { maps, error, isLoading, reload } = useScenarioCatalog();
  const items = useMemo(() => maps?.map((map) => ({ ...map, key: map.id, muted: !resolveScenarioStatus(map).canStart })) ?? NO_MAPS, [maps]);
  const onActivate = useCallback((map) => {
    if (resolveScenarioStatus(map).canStart) onChoose(map.id);
  }, [onChoose]);
  const [selectedIndex, setSelectedIndex] = useMenuKeyboard(items, { onActivate, onBack });
  useEffect(() => {
    const index = items.findIndex((map) => map.id === selectedId);
    if (index >= 0) setSelectedIndex(index);
  }, [items]); // eslint-disable-line react-hooks/exhaustive-deps
  const selected = items[selectedIndex] ?? null;
  const opening = openingId ? items.find((map) => map.id === openingId) ?? null : null;

  return (
    <div className="mm-library-grid ng-scenario-grid">
      <div className="mm-library-column">
        <ViewState isLoading={isLoading} error={error} hasData={Boolean(maps)} isEmpty={!items.length} onRetry={reload}
          errorTitle="Katalog scenarija nije učitan" loadingMessage="Učitavanje kataloga…"
          empty={{ title: 'Katalog je prazan', message: 'Napravi prvu mapu u editoru (Scenariji › Nova mapa).' }}>
          {() => (
            <LibraryList items={items} selectedIndex={selectedIndex} onSelect={setSelectedIndex} onActivate={onActivate}
              label="Scenariji" renderItem={(map) => <ScenarioRow map={map} isChosen={map.id === selectedId} isOpening={map.id === openingId} />} />
          )}
        </ViewState>
      </div>
      {selected ? (
        <GamePanel as="aside" main className="mm-library-detail" aria-label="Izabrani scenarij" aria-live="polite">
          <WizardScenarioDetail map={selected} isChosen={selected.id === selectedId} opening={opening} onChoose={onActivate} />
        </GamePanel>
      ) : null}
    </div>
  );
}

export default WizardMapStep;
