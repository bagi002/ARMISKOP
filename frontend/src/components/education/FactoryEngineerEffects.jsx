import { ENGINEER_SKILLS } from '../../../../shared/education/index.js';
import { formatShare, marginalGain, skillMeta } from '../../utils/educationUi';
import { EngineerAvatar, SkillChip } from './EducationBadges';
import { FillBar } from '../ui';

const SAMPLE_LEVEL = 3;

// Detalj fabrike: efekat svake vestine prema maksimumu i koliko bi dodao sledeci inzenjer nivoa 3.
function FactoryEngineerEffects({ factory }) {
  const effects = factory.engineerEffects ?? {};
  const engineers = factory.engineers ?? [];
  return (
    <section className="factory-engineer-effects" aria-label="Inženjeri fabrike">
      <header>
        <strong>Inženjeri</strong>
        <span className="ui-muted">
          {factory.engineerSeats === undefined ? `${engineers.length} u fabrici` : `${engineers.length} / ${factory.engineerSeats} mjesta`}
          {engineers.length === 0 ? ' · inženjeri sami dolaze iz univerziteta države' : ''}
          {factory.seatTransitionTurns > 0 ? ` · višak ostaje još ${factory.seatTransitionTurns} poteza, pa traži novo mjesto` : ''}
        </span>
      </header>
      {engineers.length > 0 ? (
        <ul className="factory-engineer-list">
          {engineers.map((engineer) => (
            <li key={engineer.id}>
              <EngineerAvatar engineer={engineer} size="sm" />
              <span>{engineer.firstName} {engineer.lastName}</span>
              <SkillChip skill={engineer.skill} compact />
            </li>
          ))}
        </ul>
      ) : null}
      <ul className="factory-effect-bars">
        {ENGINEER_SKILLS.map((skill) => {
          const value = effects[skill.key] ?? 0;
          const meta = skillMeta(skill.key);
          return (
            <li key={skill.key} className={`skill-${skill.key}`}>
              <span className="factory-effect-label"><span aria-hidden="true">{meta.icon}</span> {meta.label}</span>
              <FillBar
                className="factory-effect-track"
                ratio={value / skill.max}
                label={`${meta.label}: ${formatShare(value)} od ${formatShare(skill.max, 0)}`}
              />
              <span className="factory-effect-value">{formatShare(value)}</span>
              <small className="ui-muted">sljedeći nivoa {SAMPLE_LEVEL}: +{formatShare(marginalGain(effects, skill.key, SAMPLE_LEVEL))}</small>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default FactoryEngineerEffects;
