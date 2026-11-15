import { Link } from 'react-router-dom';
import { ENGINEER_CAREER_TURNS } from '../../../../shared/education/index.js';
import { cityPath, statePath } from '../../utils/cityEconomyUi';
import { RETIRING_TURNS } from '../../utils/engineerFilters';
import { turnsToYears } from '../../utils/educationUi';

function EngineerWorkplace({ simulationId, engineer }) {
  if (engineer.status === 'government') {
    return (
      <span className="engineer-workplace">
        <Link to={`${statePath(simulationId, engineer.governmentStateId ?? engineer.workStateId)}?tab=government`} onClick={(event) => event.stopPropagation()}>
          {engineer.governmentPostLabel}
        </Link>
        <small className="muted-text">Vlada drzave {engineer.governmentStateName ?? engineer.workStateName}</small>
      </span>
    );
  }
  if (engineer.status !== 'employed') {
    return <span className="engineer-unemployed">Trazi posao{engineer.unemployedSince !== null ? ` od poteza ${engineer.unemployedSince}` : ''}</span>;
  }
  return (
    <span className="engineer-workplace">
      <Link to={cityPath(simulationId, engineer.cityId)} onClick={(event) => event.stopPropagation()}>{engineer.factoryName}</Link>
      <small className="muted-text">{engineer.cityName} · fabrika nv. {engineer.factoryLevel}</small>
    </span>
  );
}

function EngineerStateCell({ engineer }) {
  return (
    <span className="engineer-state-cell">
      <span className="state-color-dot" style={{ background: engineer.workStateColor ?? 'var(--border)' }} aria-hidden="true" />
      {engineer.workStateName}
      {engineer.confederationId !== null && engineer.confederationId !== undefined ? (
        <small className="engineer-confederation" title={`Konfederacija: ${engineer.confederationName}`}>
          <span className="state-color-dot" style={{ background: engineer.confederationColor ?? 'var(--border)' }} aria-hidden="true" />
          {engineer.confederationName}
        </small>
      ) : null}
      {engineer.isEmigrant ? <small className="engineer-emigrant" title={`Drzavljanin: ${engineer.nationalityName}`}>iz: {engineer.homeStateName}</small> : null}
    </span>
  );
}

// Preostala karijera: traka od 40 poteza, upozorenje u poslednjoj godini.
function CareerMeter({ remainingTurns }) {
  const percent = Math.max(0, Math.min(100, (remainingTurns / ENGINEER_CAREER_TURNS) * 100));
  const isRetiring = remainingTurns <= RETIRING_TURNS;
  return (
    <span className={`engineer-career-meter ${isRetiring ? 'retiring' : ''}`} title={`${remainingTurns} poteza do penzije`}>
      <span className="engineer-career-track"><span style={{ width: `${percent}%` }} /></span>
      <small>{isRetiring ? `penzija za ${remainingTurns}` : turnsToYears(remainingTurns)}</small>
    </span>
  );
}

function EngineerLevelCell({ engineer }) {
  return (
    <span className="engineer-level-cell" title={`${Math.round(engineer.xpIntoLevel)} / ${engineer.xpForNextLevel} XP do nivoa ${engineer.level + 1}`}>
      <span className="engineer-level-number">Nv. {engineer.level}</span>
      <span className="engineer-xp-track"><span style={{ width: `${Math.max(0, Math.min(100, engineer.progressPercent))}%` }} /></span>
    </span>
  );
}

export { CareerMeter, EngineerLevelCell, EngineerStateCell, EngineerWorkplace };
