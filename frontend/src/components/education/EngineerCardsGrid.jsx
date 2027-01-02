import { skillMeta } from '../../utils/educationUi';
import { EngineerAvatar, SkillChip } from './EducationBadges';
import {
  CareerMeter, EngineerLevelCell, EngineerPerkCell, EngineerProfessionCell, EngineerStateCell, EngineerWorkplace
} from './EngineerCells';

function EngineerCardsGrid({ simulationId, engineers, selectedId, onSelect }) {
  return (
    <ul className="engineer-cards">
      {engineers.map((engineer) => {
        const isSelected = String(engineer.id) === selectedId;
        return (
          <li key={engineer.id}>
            <div
              role="button"
              tabIndex={0}
              className={`ui-panel engineer-card skill-${engineer.skill} ${isSelected ? 'selected' : ''}`}
              aria-pressed={isSelected} data-world-entry={engineer.id}
              title={skillMeta(engineer.skill).effect}
              onClick={() => onSelect(String(engineer.id))}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  onSelect(String(engineer.id));
                }
              }}
            >
              <span className="engineer-card-head">
                <EngineerAvatar engineer={engineer} size="lg" />
                <span>
                  <strong>{engineer.fullName}</strong>
                  <SkillChip skill={engineer.skill} />
                </span>
              </span>
              <EngineerLevelCell engineer={engineer} />
              <EngineerProfessionCell engineer={engineer} />
              <EngineerPerkCell engineer={engineer} />
              <EngineerStateCell engineer={engineer} />
              <EngineerWorkplace simulationId={simulationId} engineer={engineer} />
              <CareerMeter remainingTurns={engineer.remainingTurns} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export default EngineerCardsGrid;
