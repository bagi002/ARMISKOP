import { useMemo } from 'react';
import { buildScenarioFacts, resolveScenarioStatus } from '../../utils/libraryUi';
import LibraryFacts from '../home/LibraryFacts';
import LibraryPreview from '../home/LibraryPreview';
import { GameButton } from '../ui';

// Pregled scenarija u čarobnjaku (REQ-SW-961): karta, opis i podaci kao u katalogu; jedina radnja je izbor.
// `opening` je scenarij čiji se šablon učitava (REQ-SW-1185): pregled ga imenuje i kad je na spisku izabran drugi.
function WizardScenarioDetail({ map, isChosen, opening = null, onChoose }) {
  const status = useMemo(() => resolveScenarioStatus(map), [map]);
  const facts = useMemo(() => buildScenarioFacts(map), [map]);
  return (
    <>
      <LibraryPreview mapId={map.id} version={map.updatedAt ?? null} ribbon={status.kind === 'soon' ? status.label : ''} />
      <div className="mm-library-info">
        <span className="mm-library-eyebrow">{map.source === 'custom' ? 'Moja mapa' : 'Ugrađeni scenarij'}</span>
        <h3 className="mm-library-title">{map.name}</h3>
        {map.description ? <p className="mm-library-summary">{map.description}</p> : null}
        <LibraryFacts facts={facts} />
        {status.reason ? (
          <p className={`mm-library-status is-${status.kind}`} role="status">
            <strong>{status.label}.</strong> {status.reason}
          </p>
        ) : null}
        {opening ? <p className="mm-library-status is-opening" role="status">Otvara se scenarij „{opening.name}“…</p> : null}
        <div className="mm-library-actions">
          <GameButton variant="primary" shortcut={status.canStart ? 'Enter' : undefined} disabled={!status.canStart}
            busy={opening?.id === map.id} busyLabel="Otvaranje…" onClick={() => onChoose(map)}>
            {isChosen ? 'Dalje sa ovim scenarijem' : 'Izaberi scenarij'}
          </GameButton>
        </div>
      </div>
    </>
  );
}

export default WizardScenarioDetail;
