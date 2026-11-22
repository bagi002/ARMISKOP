import { Link } from 'react-router-dom';
import { formatEur } from '../../utils/cityEconomyUi';
import { describeGraduateRate, profileIcon, profileLabel } from '../../utils/educationUi';
import { Chip, FillBar } from '../ui';

// Kartica univerziteta sveta na UI panelu (REQ-SW-258, REQ-SW-630).
function UniversityWorldCard({ simulationId, university }) {
  const progress = Math.max(0, Math.min(1, university.progressPercent / 100));
  return (
    <Link
      to={`/simulations/${simulationId}/cities/${university.cityId}?tab=universities&university=${university.id}`}
      className={`ui-panel university-world-card skill-${university.profile} ${university.isClosed ? 'closed' : ''}`}
    >
      <span className="university-card-head">
        <span className="university-card-icon" aria-hidden="true">{profileIcon(university.profile)}</span>
        <span className="university-card-title">
          <strong title={university.name}>{university.name}</strong>
          <small>
            <span className="state-color-swatch" style={{ background: university.stateColor ?? 'var(--ui-forest)' }} aria-hidden="true" />
            {university.cityName} · {university.stateName}
          </small>
          <span className="university-card-profile">{profileLabel(university.profile)}</span>
        </span>
        {university.isClosed ? <Chip tone="red">Zatvoren</Chip> : null}
      </span>
      <span className="university-card-level">
        <span>
          <strong>Nivo {university.level}</strong>
          <span className={university.dropsNextTurn ? 'warn' : ''}>{university.dropsNextTurn ? 'pada sledeceg poteza' : `${Math.round(university.progressPercent)}% do sledeceg`}</span>
        </span>
        <FillBar ratio={progress} label="Napredak univerziteta" tone={university.dropsNextTurn ? 'warn' : ''} className="university-card-track" />
      </span>
      <dl className="university-card-facts">
        <div><dt>Diplomci</dt><dd>{university.isClosed ? '-' : describeGraduateRate(university.expectedGraduates)}</dd></div>
        <div><dt>Aktivni</dt><dd>{university.activeGraduates}</dd></div>
        <div><dt>Odrzavanje</dt><dd>{university.isClosed ? '-' : `−${formatEur(university.upkeep)}`}</dd></div>
      </dl>
    </Link>
  );
}

function UniversityWorldCards({ simulationId, universities }) {
  return (
    <ul className="university-world-cards" aria-label="Univerziteti sveta">
      {universities.map((university) => (
        <li key={university.id}><UniversityWorldCard simulationId={simulationId} university={university} /></li>
      ))}
    </ul>
  );
}

export default UniversityWorldCards;
