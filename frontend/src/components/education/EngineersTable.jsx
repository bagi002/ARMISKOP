import { EngineerAvatar, SkillChip } from './EducationBadges';
import { CareerMeter, EngineerLevelCell, EngineerStateCell, EngineerWorkplace } from './EngineerCells';
import EngineerPerkChip from '../government/EngineerPerkChip';

// Red se bira klikom ili tastaturom (Enter/razmak) i otvara bocni detalj (REQ-SW-258).
function EngineersTable({ simulationId, engineers, selectedId, onSelect }) {
  return (
    <div className="selectable-table-wrap">
      <table className="selectable-table engineers-table" aria-label="Inzenjeri">
        <thead>
          <tr>
            <th>Inzenjer</th>
            <th>Vestina</th>
            <th>Nivo</th>
            <th>Perk</th>
            <th>Drzava</th>
            <th>Posao</th>
            <th>Karijera</th>
          </tr>
        </thead>
        <tbody>
          {engineers.map((engineer) => (
            <tr
              key={engineer.id}
              className={String(engineer.id) === selectedId ? 'selected' : ''}
              tabIndex={0}
              aria-selected={String(engineer.id) === selectedId}
              onClick={() => onSelect(String(engineer.id))}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  onSelect(String(engineer.id));
                }
              }}
            >
              <td data-label="Inzenjer">
                <span className="engineer-name-cell">
                  <EngineerAvatar engineer={engineer} size="sm" />
                  <span>
                    <strong>{engineer.fullName}</strong>
                    <small className="muted-text">{engineer.universityName}</small>
                  </span>
                </span>
              </td>
              <td data-label="Vestina"><SkillChip skill={engineer.skill} /></td>
              <td data-label="Nivo"><EngineerLevelCell engineer={engineer} /></td>
              <td data-label="Perk"><EngineerPerkChip engineer={engineer} /></td>
              <td data-label="Drzava"><EngineerStateCell engineer={engineer} /></td>
              <td data-label="Posao"><EngineerWorkplace simulationId={simulationId} engineer={engineer} /></td>
              <td data-label="Karijera"><CareerMeter remainingTurns={engineer.remainingTurns} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default EngineersTable;
