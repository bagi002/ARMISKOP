import { GameButton, SectionHeader, StatTile } from '../ui';

// Pokazatelj i njegov postojeći radni prikaz dijele istu karticu.
function StateTaskOverview({ title, metrics, actions }) {
  return (
    <section className="state-task-overview" aria-label={title}>
      <SectionHeader title={title} as="h3" />
      <div className="se-kpis">
        {metrics.map(({ key, ...metric }) => {
          const action = actions[key];
          return (
            <div className="state-task-metric" key={key}>
              <StatTile {...metric} />
              {action ? <GameButton size="small" variant="ghost" onClick={action.open}>{action.label}</GameButton> : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default StateTaskOverview;
