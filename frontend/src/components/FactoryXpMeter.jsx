import { formatXp, resolveFactoryTone } from '../utils/cityEconomyUi';

// Nivo fabrike i napredak XP ka sledecem nivou; compact = varijanta za tabele.
function FactoryXpMeter({ factory, compact = false }) {
  const tone = resolveFactoryTone(factory);
  const percent = Math.max(0, Math.min(100, factory.progressPercent));
  return (
    <div className={`factory-xp-meter ${compact ? 'compact' : ''}`} title={`Ukupno ${formatXp(factory.xp)}`}>
      <span className={`factory-level-badge ${tone}`}>Nv. {factory.level}</span>
      <div className="factory-xp-track">
        <div className={`city-meter ${tone}`}><span style={{ width: `${percent}%` }} /></div>
        <small className="muted-text">
          {formatXp(factory.xpIntoLevel)} / {formatXp(factory.xpForNextLevel)}
          {compact ? '' : ` · jos ${formatXp(factory.xpToNextLevel)} do nivoa ${factory.level + 1}`}
        </small>
      </div>
    </div>
  );
}

export default FactoryXpMeter;
