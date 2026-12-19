import { useMemo } from 'react';
import { buildScenarioFacts, resolveScenarioActions, resolveScenarioStatus, sourceLabel } from '../../utils/libraryUi';
import { Chip, GameButton } from '../ui';
import LibraryFacts from './LibraryFacts';
import LibraryPreview from './LibraryPreview';

// Pregled izabranog scenarija (REQ-SW-578, REQ-SW-585, REQ-SW-960): "Pokreni" otvara čarobnjak sa ovom mapom,
// nedostupan scenarij ima neaktivnu radnju i razlog; uređivanje u editoru, dupliranje i brisanje su odvojene radnje.
function ScenarioDetail({ map, isBusy, onDuplicate, onDelete }) {
  const status = useMemo(() => resolveScenarioStatus(map), [map]);
  const actions = useMemo(() => resolveScenarioActions(map), [map]);
  const facts = useMemo(() => buildScenarioFacts(map), [map]);
  return (
    <>
      <LibraryPreview mapId={map.id} version={map.updatedAt ?? null} ribbon={status.kind === 'soon' ? status.label : ''} />
      <div className="mm-library-info">
        <span className="mm-library-eyebrow">{map.source === 'custom' ? 'Moja mapa' : 'Ugrađeni scenarij'}</span>
      <h3 className="mm-library-title">{map.name}</h3>
        <div className="mm-library-chips">
          <Chip tone={map.source === 'custom' ? 'green' : 'gold'}>{sourceLabel(map)}</Chip>
          {map.fixedGeography ? <Chip tone="gold" title="Granice, gradovi i rijeke su sa stvarne karte; u editoru se uređuju četkom">Stvarna geografija</Chip> : null}
          {map.outdated ? <Chip tone="red" title="Mapa je napravljena starijim generatorom; oblik se može razlikovati">Zastarjela</Chip> : null}
        </div>
        {map.description ? <p className="mm-library-summary">{map.description}</p> : null}
        <LibraryFacts facts={facts} />
        {status.reason ? (
          <p className={`mm-library-status is-${status.kind}`} role="status">
            <strong>{status.label}.</strong> {status.reason}
          </p>
        ) : null}
        <div className="mm-library-actions">
          {actions.canStart
            ? <GameButton variant="primary" to={actions.startPath} shortcut="Enter">{actions.newGameLabel}</GameButton>
            : <GameButton variant="primary" disabled>{actions.newGameLabel}</GameButton>}
          {actions.canEdit ? <GameButton variant="ghost" to={actions.editPath}>{actions.editLabel}</GameButton> : null}
          {actions.canDuplicate ? <GameButton onClick={() => onDuplicate(map)} busy={isBusy} busyLabel="Dupliranje…">Dupliraj</GameButton> : null}
          {actions.canDelete ? <GameButton variant="danger" onClick={() => onDelete(map)} disabled={isBusy} shortcut="Del">Obriši mapu</GameButton> : null}
        </div>
      </div>
    </>
  );
}

export default ScenarioDetail;
