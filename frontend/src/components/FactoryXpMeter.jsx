import { formatXp, resolveFactoryTone } from '../utils/cityEconomyUi';
import { FillBar } from './ui';

// Nivo fabrike i napredak XP ka sledecem nivou; compact = varijanta za tabele.
function FactoryXpMeter({ factory, compact = false }) {
  const tone = resolveFactoryTone(factory);
  return (
    <div className={`factory-xp-meter ${compact ? 'compact' : ''}`} title={`Ukupno ${formatXp(factory.xp)}`}>
      <span className={`factory-level-badge ${tone}`}>Nv. {factory.level}</span>
      <div className="factory-xp-track">
        <FillBar ratio={factory.progressPercent / 100} tone={tone} label={`Napredak do nivoa ${factory.level + 1}`} />
        <small className="ui-muted">
          {formatXp(factory.xpIntoLevel)} / {formatXp(factory.xpForNextLevel)}
          {compact ? '' : ` · jos ${formatXp(factory.xpToNextLevel)} do nivoa ${factory.level + 1}`}
        </small>
      </div>
    </div>
  );
}

export default FactoryXpMeter;
