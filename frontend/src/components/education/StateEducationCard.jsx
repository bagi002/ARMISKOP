import { ENGINEER_SKILLS } from '../../../../shared/education/index.js';
import { formatEur } from '../../utils/cityEconomyUi';
import { SKILL_COLORS } from '../../utils/educationUi';
import NationalityDonut from '../NationalityDonut';
import StateKnowledgeIndex from './StateKnowledgeIndex';
import { GameButton, GamePanel } from '../ui';


function buildSkillSlices(bySkill, total) {
  return ENGINEER_SKILLS
    .map((skill) => ({ key: skill.key, label: skill.label, color: SKILL_COLORS[skill.key], percent: total > 0 ? ((bySkill[skill.key] ?? 0) / total) * 100 : 0 }))
    .filter((slice) => slice.percent > 0);
}

// Diplomci (gore) i odlazak u penziju/inostranstvo (dole) za poslednjih 12 poteza (SVG, REQ-SW-630).
function EducationHistory({ history }) {
  if (history.length === 0) return null;
  const peak = Math.max(1, ...history.map((entry) => Math.max(entry.graduates + entry.immigrants, entry.retirements + entry.emigrants)));
  const barWidth = 100 / history.length;
  return (
    <svg className="state-education-history" viewBox="0 0 100 100" preserveAspectRatio="none" aria-label="Priliv i odliv inženjera po potezu">
      {history.map((entry, index) => {
        const inflow = ((entry.graduates + entry.immigrants) / peak) * 45;
        const outflow = ((entry.retirements + entry.emigrants) / peak) * 45;
        const x = index * barWidth + barWidth * 0.15;
        const width = barWidth * 0.7;
        return (
          <g key={entry.turnNumber} className="state-education-history-bar">
            <title>{`Potez ${entry.turnNumber}: +${entry.graduates} diplomaca, +${entry.immigrants} doselilo, −${entry.retirements} penzija, −${entry.emigrants} odselilo`}</title>
            <rect className="inflow" x={x} y={50 - inflow} width={width} height={inflow} />
            <rect className="outflow" x={x} y={50} width={width} height={outflow} />
          </g>
        );
      })}
      <line className="state-education-history-axis" x1="0" y1="50" x2="100" y2="50" />
    </svg>
  );
}

function BrainDrainNote({ gdp, knowledge }) {
  const knowledgeRisk = Boolean(knowledge?.isRisk);
  if (!knowledgeRisk && (gdp?.gdpPerCapita == null || gdp.threshold == null)) return null;
  if (!gdp?.isRisk && !knowledgeRisk) {
    return <p className="ui-muted state-education-safe">BDP po stanovniku i indeks znanja su iznad praga odliva mozgova.</p>;
  }
  return (
    <p className="state-education-risk">
      {gdp?.isRisk ? `BDP po stanovniku (${formatEur(gdp.gdpPerCapita)}) je ispod 75% svjetskog prosjeka (${formatEur(gdp.threshold)}). ` : ''}
      {knowledgeRisk ? 'Indeks znanja je ispod 50% svjetskog prosjeka. ' : ''}
      Inženjeri mogu otići u bogatije ili obrazovanije države.
    </p>
  );
}

function StateEducationLinks({ simulationId, stateId, children }) {
  return (
    <div className="state-education-links">
      {children}
      <GameButton variant="ghost" className="state-education-link" to={`/simulations/${simulationId}/universities?state=${stateId}`}>
        Univerziteti države
      </GameButton>
      <GameButton variant="ghost" className="state-education-link" to={`/simulations/${simulationId}/engineers?state=${stateId}`}>
        Inženjeri države
      </GameButton>
    </div>
  );
}

function StateEducationCard({ simulationId, stateId, education, embedded = false }) {
  if (!education) return null;
  const slices = buildSkillSlices(education.bySkill ?? {}, education.engineerCount);
  const history = education.history ?? [];
  const content = (
    <>
      {!embedded ? <header className="state-stats-card-head">
        <h3>Obrazovanje</h3>
        {education.gdp?.isRisk || education.knowledge?.isRisk ? <span className="city-rank-badge warning">odliv mozgova</span> : null}
      </header> : <BrainDrainNote gdp={education.gdp} knowledge={education.knowledge} />}
      <div className="state-education-body">
        {education.engineerCount > 0 ? (
          <NationalityDonut slices={slices} centerValue={String(education.engineerCount)} centerLabel="inženjera" />
        ) : !embedded ? <span className="state-education-placeholder" aria-hidden="true">🎓</span> : null}
        <dl className="state-stats-facts">
          <div>
            <dt>Univerziteti</dt>
            <dd>{education.universityCount}{education.closedUniversityCount > 0 ? ` (${education.closedUniversityCount} zatvoreno)` : ''}</dd>
          </div>
          <div><dt>Održavanje</dt><dd className={education.upkeepPerTurn > 0 ? 'negative' : ''}>{education.upkeepPerTurn > 0 ? '−' : ''}{formatEur(education.upkeepPerTurn)} / potez</dd></div>
          <div><dt>Zaposleni inženjeri</dt><dd>{education.employedCount} od {education.engineerCount}</dd></div>
          <div><dt>Strani / naši u inostranstvu</dt><dd>{education.foreignCount} / {education.abroadCount}</dd></div>
        </dl>
      </div>
      {slices.length > 0 ? (
        <ul className="university-skill-legend">
          {slices.map((slice) => <li key={slice.key} className={`skill-${slice.key}`}>{slice.label} {education.bySkill[slice.key]}</li>)}
        </ul>
      ) : null}
      <StateKnowledgeIndex knowledge={education.knowledge} />
      {embedded && history.length ? (
        <div className="ks-people-history">
          <h4>Priliv i odliv inženjera po potezu</h4>
          <EducationHistory history={history} />
        </div>
      ) : <EducationHistory history={history} />}
      {!embedded ? <BrainDrainNote gdp={education.gdp} knowledge={education.knowledge} /> : null}
    </>
  );
  return embedded ? <div className="ks-people-education-report">{content}</div> : (
    <GamePanel chamfered={false} eyebrow="Izvještaj" className="state-education-card">
      {content}
      <StateEducationLinks simulationId={simulationId} stateId={stateId} />
    </GamePanel>
  );
}

export { StateEducationLinks };
export default StateEducationCard;
