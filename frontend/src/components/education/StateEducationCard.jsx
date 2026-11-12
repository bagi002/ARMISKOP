import { Link } from 'react-router-dom';
import { ENGINEER_SKILLS } from '../../../../shared/education/index.js';
import { formatEur } from '../../utils/cityEconomyUi';
import { SKILL_COLORS } from '../../utils/educationUi';
import NationalityDonut from '../NationalityDonut';
import StateKnowledgeIndex from './StateKnowledgeIndex';

function buildSkillSlices(bySkill, total) {
  return ENGINEER_SKILLS
    .map((skill) => ({ key: skill.key, label: skill.label, color: SKILL_COLORS[skill.key], percent: total > 0 ? ((bySkill[skill.key] ?? 0) / total) * 100 : 0 }))
    .filter((slice) => slice.percent > 0);
}

// Diplomci (gore) i odlazak u penziju/inostranstvo (dole) za poslednjih 12 poteza.
function EducationHistory({ history }) {
  if (history.length === 0) return null;
  const peak = Math.max(1, ...history.map((entry) => Math.max(entry.graduates + entry.immigrants, entry.retirements + entry.emigrants)));
  return (
    <div className="state-education-history" aria-label="Priliv i odliv inzenjera po potezu">
      {history.map((entry) => (
        <span
          key={entry.turnNumber}
          className="state-education-history-bar"
          title={`Potez ${entry.turnNumber}: +${entry.graduates} diplomaca, +${entry.immigrants} doselilo, −${entry.retirements} penzija, −${entry.emigrants} odselilo`}
        >
          <span className="inflow" style={{ height: `${((entry.graduates + entry.immigrants) / peak) * 50}%` }} />
          <span className="outflow" style={{ height: `${((entry.retirements + entry.emigrants) / peak) * 50}%` }} />
        </span>
      ))}
    </div>
  );
}

function BrainDrainNote({ gdp, knowledge }) {
  const knowledgeRisk = Boolean(knowledge?.isRisk);
  if (!knowledgeRisk && (gdp.gdpPerCapita === null || gdp.threshold === null)) return null;
  if (!gdp.isRisk && !knowledgeRisk) {
    return <p className="muted-text state-education-safe">BDP po stanovniku i indeks znanja su iznad praga odliva mozgova.</p>;
  }
  return (
    <p className="state-education-risk">
      {gdp.isRisk ? `BDP po stanovniku (${formatEur(gdp.gdpPerCapita)}) je ispod 75% svetskog proseka (${formatEur(gdp.threshold)}). ` : ''}
      {knowledgeRisk ? 'Indeks znanja je ispod 50% svetskog proseka. ' : ''}
      Inzenjeri mogu otici u bogatije ili obrazovanije drzave.
    </p>
  );
}

function StateEducationCard({ simulationId, stateId, education }) {
  if (!education) return null;
  const slices = buildSkillSlices(education.bySkill, education.engineerCount);
  return (
    <article className="state-stats-card state-education-card">
      <header className="state-stats-card-head">
        <h3>Obrazovanje</h3>
        {education.gdp.isRisk || education.knowledge?.isRisk ? <span className="city-rank-badge warning">odliv mozgova</span> : null}
      </header>
      <div className="state-education-body">
        {education.engineerCount > 0 ? (
          <NationalityDonut slices={slices} centerValue={String(education.engineerCount)} centerLabel="inzenjera" />
        ) : <span className="state-education-placeholder" aria-hidden="true">🎓</span>}
        <dl className="state-stats-facts">
          <div>
            <dt>Univerziteti</dt>
            <dd>{education.universityCount}{education.closedUniversityCount > 0 ? ` (${education.closedUniversityCount} zatvoreno)` : ''}</dd>
          </div>
          <div><dt>Odrzavanje</dt><dd className={education.upkeepPerTurn > 0 ? 'negative' : ''}>{education.upkeepPerTurn > 0 ? '−' : ''}{formatEur(education.upkeepPerTurn)} / potez</dd></div>
          <div><dt>Zaposleni inzenjeri</dt><dd>{education.employedCount} od {education.engineerCount}</dd></div>
          <div><dt>Strani / nasi u inostranstvu</dt><dd>{education.foreignCount} / {education.abroadCount}</dd></div>
        </dl>
      </div>
      {slices.length > 0 ? (
        <ul className="university-skill-legend">
          {slices.map((slice) => <li key={slice.key} className={`skill-${slice.key}`}>{slice.label} {education.bySkill[slice.key]}</li>)}
        </ul>
      ) : null}
      <StateKnowledgeIndex knowledge={education.knowledge} />
      <EducationHistory history={education.history} />
      <BrainDrainNote gdp={education.gdp} knowledge={education.knowledge} />
      <div className="state-education-links">
        <Link to={`/simulations/${simulationId}/universities?state=${stateId}`} className="button ghost state-education-link">
          Univerziteti drzave
        </Link>
        <Link to={`/simulations/${simulationId}/engineers?state=${stateId}`} className="button ghost state-education-link">
          Inzenjeri drzave
        </Link>
      </div>
    </article>
  );
}

export default StateEducationCard;
