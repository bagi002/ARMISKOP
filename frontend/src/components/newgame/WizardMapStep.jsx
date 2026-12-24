import { useCallback, useEffect, useMemo, useState } from 'react';
import useMenuKeyboard from '../../hooks/useMenuKeyboard';
import useScenarioCatalog from '../../hooks/useScenarioCatalog';
import { buildScenarioItems, groupScenariosByStatus, resolveScenarioStatus } from '../../utils/libraryUi';
import LibraryList from '../home/LibraryList';
import ScenarioRow from '../home/ScenarioRow';
import ScenarioSoonToggle from '../home/ScenarioSoonToggle';
import { GamePanel, ViewState } from '../ui';
import WizardScenarioDetail from './WizardScenarioDetail';

// Korak 2 "Scenarij" (REQ-SW-578/579, REQ-SW-961, REQ-SW-1403): isti redoslijed i raspored kao katalog "Scenariji"
// (spremni, moje mape koje traže dopunu, pa sklopljeno "Uskoro"). Nedostupan scenarij se može izabrati da se vidi razlog.
// Dok se scenarij otvara (openingId, REQ-SW-1185), njegov red i pregled to kažu; spisak ostaje upotrebljiv.
// Kad je moguć samo jedan scenarij, prvi ulazak ga bira sam (onlyChoiceRef, REQ-SW-1438); povratak pokazuje spisak.
function WizardMapStep({ selectedId, openingId = null, onlyChoiceRef = null, onChoose, onBack }) {
  const { maps, error, isLoading, reload } = useScenarioCatalog();
  const [showSoon, setShowSoon] = useState(false);
  const groups = useMemo(() => groupScenariosByStatus(maps), [maps]);
  useEffect(() => {
    if (selectedId && groups.soon.some((map) => map.id === selectedId)) setShowSoon(true);
  }, [groups.soon, selectedId]);
  useEffect(() => {
    if (!maps || !onlyChoiceRef?.current) return;
    onlyChoiceRef.current = false;
    if (!selectedId && groups.ready.length === 1 && !groups.blocked.length) onChoose(groups.ready[0].id);
  }, [maps, groups, onChoose, onlyChoiceRef, selectedId]);
  const items = useMemo(() => buildScenarioItems(groups, showSoon), [groups, showSoon]);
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
  const noReady = Boolean(maps) && groups.ordered.length > 0 && !groups.ready.length;

  return (
    <div className="mm-library-grid ng-scenario-grid">
      <div className="mm-library-column">
        <ViewState isLoading={isLoading} error={error} hasData={Boolean(maps)} isEmpty={!groups.ordered.length} onRetry={reload}
          errorTitle="Katalog scenarija nije učitan" loadingMessage="Učitavanje kataloga…"
          empty={{ title: 'Katalog je prazan', message: 'Napravi prvu mapu u editoru (Scenariji › Nova mapa).' }}>
          {() => (
            <>
              {noReady ? (
                <p className="mm-library-status mm-scenario-notice" role="status">
                  Nijedan scenarij još nije spreman za igru. Dopuni mapu u meniju Scenariji › Uredi ili napravi novu mapu.
                </p>
              ) : null}
              {items.length ? (
                <LibraryList items={items} selectedIndex={selectedIndex} onSelect={setSelectedIndex} onActivate={onActivate}
                  label="Scenariji" renderItem={(map) => <ScenarioRow map={map} isChosen={map.id === selectedId} isOpening={map.id === openingId} />} />
              ) : null}
              <ScenarioSoonToggle count={groups.soon.length} isOpen={showSoon} onToggle={() => setShowSoon((value) => !value)} />
            </>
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
