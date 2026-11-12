import { initials, levelTone, skillMeta } from '../../utils/educationUi';

function SkillChip({ skill, compact = false }) {
  const meta = skillMeta(skill);
  return (
    <span className={`skill-chip skill-${skill} ${compact ? 'compact' : ''}`} title={`${meta.label}: ${meta.effect}`}>
      <span className="skill-chip-icon" aria-hidden="true">{meta.icon}</span>
      {compact ? <span className="visually-hidden">{meta.label}</span> : meta.label}
    </span>
  );
}

function LevelBadge({ level }) {
  return <span className={`engineer-level-badge ${levelTone(level)}`} title={`Nivo ${level}`}>{level}</span>;
}

// Inicijali u krugu boje vestine sa bedzom nivoa.
function EngineerAvatar({ engineer, size = 'md' }) {
  const meta = skillMeta(engineer.skill);
  return (
    <span
      className={`engineer-avatar skill-${engineer.skill} size-${size}`}
      title={`${engineer.firstName} ${engineer.lastName} · ${meta.label} · nivo ${engineer.level}`}
    >
      {initials(engineer.firstName, engineer.lastName)}
      <span className={`engineer-avatar-level ${levelTone(engineer.level)}`}>{engineer.level}</span>
    </span>
  );
}

export { EngineerAvatar, LevelBadge, SkillChip };
