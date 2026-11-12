import { formatEur } from '../../utils/cityEconomyUi';
import DashCard from './DashCard';

// Kratak prikaz obrazovanja na Pregledu; ceo blok (vestine, indeks znanja, istorija) je u kartici Obrazovanje.
function StateEducationSummary({ education, onOpen }) {
  const action = <button type="button" className="button ghost" onClick={onOpen}>Obrazovanje →</button>;
  if (!education) return <DashCard title="Obrazovanje" action={action} className="state-summary-card"><p className="muted-text">Nema podataka.</p></DashCard>;
  const risk = education.gdp?.isRisk || education.knowledge?.isRisk;
  return (
    <DashCard title="Obrazovanje" meta={risk ? 'odliv mozgova' : null} action={action} className={`state-summary-card ${risk ? 'is-risk' : ''}`}>
      <strong className="state-summary-value">{education.engineerCount} <small>inzenjera</small></strong>
      <ul className="state-summary-list">
        <li>
          <span className="state-summary-name">Univerziteti</span>
          <span className="state-summary-amount">{education.universityCount}</span>
        </li>
        <li>
          <span className="state-summary-name">Zaposleni inzenjeri</span>
          <span className="state-summary-amount">{education.employedCount} od {education.engineerCount}</span>
        </li>
        <li>
          <span className="state-summary-name">Odrzavanje / potez</span>
          <span className={`state-summary-amount ${education.upkeepPerTurn > 0 ? 'negative' : ''}`}>
            {education.upkeepPerTurn > 0 ? '−' : ''}{formatEur(education.upkeepPerTurn)}
          </span>
        </li>
      </ul>
    </DashCard>
  );
}

export default StateEducationSummary;
