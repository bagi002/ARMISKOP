import { Link } from 'react-router-dom';
import { resolveCurrentMonthName, resolveCurrentYear } from '../../utils/simulationDate';
import { resolveGameMode } from '../../utils/gameModeUi';

// Desni panel glavnog menija: brifing posljednje partije ili poziv na prvu partiju (REQ-SW-569).
function LastGameBriefing({ simulation, isLoading }) {
  if (isLoading) return <aside className="mm-briefing is-loading" aria-hidden="true" />;

  if (!simulation) {
    return (
      <aside className="mm-briefing" aria-label="Posljednja partija">
        <span className="mm-briefing-eyebrow">Srediste · Nema aktivnih operacija</span>
        <h3>Jos nema partija</h3>
        <p>Izaberi „Nova igra”, odredi mod i preuzmi komandu nad svojom drzavom.</p>
      </aside>
    );
  }

  const stats = [
    { label: 'Potez', value: Number(simulation.turnNumber) || 0 },
    { label: 'Datum', value: `${resolveCurrentMonthName(simulation.currentMonth)} ${resolveCurrentYear(simulation)}` },
    { label: 'Drzave', value: Number(simulation.stateCount) || 0 }
  ];

  return (
    <aside className="mm-briefing" aria-label="Posljednja partija">
      <span className="mm-briefing-eyebrow">Posljednja operacija</span>
      <h3>{simulation.name}</h3>
      <span className="mm-briefing-mode">{resolveGameMode(simulation.mode).title}</span>
      <dl className="mm-briefing-stats">
        {stats.map((stat) => (
          <div key={stat.label}>
            <dt>{stat.label}</dt>
            <dd>{stat.value}</dd>
          </div>
        ))}
      </dl>
      <Link to={`/simulations/${simulation.id}`} className="mm-briefing-action" tabIndex={-1}>Preuzmi komandu ›</Link>
    </aside>
  );
}

export default LastGameBriefing;
