import { Chip } from '../ui';
import TurnControl from '../shell/TurnControl';
import { TOUR } from '../../tutorial/tutorialTargets';
import { resolveGameMode } from '../../utils/gameModeUi';
import { resolveCurrentMonthName, resolveCurrentYear } from '../../utils/simulationDate';

// Hero Sredista (REQ-SW-584, REQ-SW-600): ime partije, mod, mapa, potez i datum; jedino dugme za potez na ovoj stranici.
function HeadquartersHero({ simulation, simulationId }) {
  const mode = resolveGameMode(simulation.mode);
  return (
    <header className="hq-hero ui-panel is-chamfered accent-gold" data-tour={TOUR.hqHero}>
      <div className="hq-hero-text">
        <span className="ui-eyebrow">Srediste · Potez {Number(simulation.turnNumber) || 0}</span>
        <h1 className="ui-title">{simulation.name}</h1>
        <div className="hq-hero-chips">
          <Chip tone={mode.tone}>{mode.title}</Chip>
          {simulation.mapName ? <Chip>{simulation.mapName}</Chip> : null}
          <Chip>{resolveCurrentMonthName(simulation.currentMonth)} {resolveCurrentYear(simulation)}</Chip>
        </div>
      </div>
      <div className="hq-hero-turn">
        <TurnControl simulationId={simulationId} />
      </div>
    </header>
  );
}

export default HeadquartersHero;
