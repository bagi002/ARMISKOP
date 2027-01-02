import { Link } from 'react-router-dom';
import { formatEur } from '../../utils/cityEconomyUi';
import { describeCenter, describeGraduateRate, describeProfessionFocus, profileIcon, profileLabel } from '../../utils/educationUi';
import useUniversityLinks from '../../hooks/useUniversityLinks';
import { Chip, FillBar } from '../ui';

// Kartica univerziteta sveta na UI panelu (REQ-SW-258, REQ-SW-630, REQ-SW-1072): iste jedinice kao tabela.
// `to` je dosije grada; bez njega je kartica samo informativna (REQ-SW-1194), bez oznake pored imena (REQ-SW-1315).
function UniversityWorldCard({ university, to, isSelected, onSelect }) {
  const Tag = onSelect ? 'button' : to ? Link : 'div';
  const progress = Math.max(0, Math.min(1, university.progressPercent / 100));
  return (
    <Tag
      {...(onSelect ? { type: 'button', 'aria-pressed': isSelected, 'data-world-entry': university.id, onClick: () => onSelect(university.id) }
        : to ? { to } : null)}
      className={`ui-panel university-world-card skill-${university.profile} ${university.isClosed ? 'closed' : ''}${isSelected ? ' is-selected' : ''}`}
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
        <div><dt>Struke</dt><dd>{describeProfessionFocus(university.professionShares)}</dd></div>
        <div><dt>Naučni centar</dt><dd>{describeCenter(university.center)}</dd></div>
        <div><dt>Održavanje po potezu</dt><dd>{university.isClosed ? '—' : `−${formatEur(university.upkeep)}`}</dd></div>
      </dl>
    </Tag>
  );
}

function UniversityWorldCards({ simulationId, universities, returnTo, selection }) {
  const { canOpen, universityHref } = useUniversityLinks(simulationId, returnTo);
  return (
    <ul className="university-world-cards" aria-label="Univerziteti svijeta">
      {universities.map((university) => (
        <li key={university.id}><UniversityWorldCard university={university} to={canOpen(university) ? universityHref(university) : null}
          isSelected={selection?.id === university.id} onSelect={selection?.onChange} /></li>
      ))}
    </ul>
  );
}

export default UniversityWorldCards;
