import { Link } from 'react-router-dom';
import { formatEur } from '../../utils/cityEconomyUi';
import { universityCityPath } from '../../utils/educationDirectoryUi';
import { describeGraduateRate, profileIcon, profileLabel } from '../../utils/educationUi';
import { Chip, FillBar } from '../ui';

// Kartica univerziteta sveta na UI panelu (REQ-SW-258, REQ-SW-630, REQ-SW-1072): iste jedinice kao tabela.
function UniversityWorldCard({ simulationId, university, returnTo }) {
  const progress = Math.max(0, Math.min(1, university.progressPercent / 100));
  return (
    <Link
      to={universityCityPath(simulationId, university, returnTo)}
      className={`ui-panel university-world-card skill-${university.profile} ${university.isClosed ? 'closed' : ''}`}
    >
      <span className="university-card-head">
        <span className="university-card-icon" aria-hidden="true">{profileIcon(university.profile)}</span>
        <span className="university-card-title">
          <strong>{university.name}</strong>
          <small>
            <span className="state-color-swatch" style={{ background: university.stateColor ?? 'var(--ui-dim)' }} aria-hidden="true" />
            {university.cityName}, {university.stateName}
          </small>
          <span className="university-card-profile">Profil: {profileLabel(university.profile)}</span>
        </span>
        {university.isClosed ? <Chip tone="red">Zatvoren</Chip> : null}
      </span>
      <span className="university-card-level">
        <span>
          <strong>Nivo {university.level}</strong>
          <span className={university.dropsNextTurn ? 'warn' : ''}>{university.dropsNextTurn ? 'pada sljedećeg poteza' : `${Math.round(university.progressPercent)}% do sljedećeg`}</span>
        </span>
        <FillBar ratio={progress} label="Napredak univerziteta" tone={university.dropsNextTurn ? 'warn' : ''} className="university-card-track" />
      </span>
      <dl className="university-card-facts">
        <div><dt>Diplomci po potezu</dt><dd>{university.isClosed ? '—' : describeGraduateRate(university.expectedGraduates)}</dd></div>
        <div><dt>Aktivni diplomci</dt><dd>{university.activeGraduates}</dd></div>
        <div><dt>Održavanje po potezu</dt><dd>{university.isClosed ? '—' : `−${formatEur(university.upkeep)}`}</dd></div>
      </dl>
    </Link>
  );
}

function UniversityWorldCards({ simulationId, universities, returnTo }) {
  return (
    <ul className="university-world-cards" aria-label="Univerziteti svijeta">
      {universities.map((university) => (
        <li key={university.id}><UniversityWorldCard simulationId={simulationId} university={university} returnTo={returnTo} /></li>
      ))}
    </ul>
  );
}

export default UniversityWorldCards;
