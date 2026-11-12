import { summarizeFactoryEffects } from '../../utils/educationUi';
import { EngineerAvatar } from './EducationBadges';

const VISIBLE_AVATARS = 5;

// Red fabrike: inicijali inzenjera (do 5, zatim "+N") i zbir efekata vestina.
function FactoryEngineersStrip({ factory }) {
  const engineers = factory.engineers ?? [];
  if (engineers.length === 0) return <small className="factory-engineers-empty muted-text">bez inzenjera</small>;
  const hidden = engineers.length - VISIBLE_AVATARS;
  const summary = summarizeFactoryEffects(factory.engineerEffects);
  return (
    <div className="factory-engineers-strip">
      <span className="factory-engineers-avatars">
        {engineers.slice(0, VISIBLE_AVATARS).map((engineer) => <EngineerAvatar key={engineer.id} engineer={engineer} size="sm" />)}
        {hidden > 0 ? <span className="engineer-avatar more size-sm">+{hidden}</span> : null}
      </span>
      {summary ? <small className="factory-engineers-summary">{summary}</small> : null}
    </div>
  );
}

export default FactoryEngineersStrip;
