import { ENGINEER_SKILLS } from '../../../../shared/education/index.js';
import { formatEur } from '../../utils/cityEconomyUi';
import { SKILL_COLORS } from '../../utils/educationUi';
import NationalityDonut from '../NationalityDonut';
import StateKnowledgeDeskBlock from './StateKnowledgeDeskBlock';

function buildSkillSlices(bySkill, total) {
  return ENGINEER_SKILLS
    .map((skill) => ({
      key: skill.key,
      label: skill.label,
      count: bySkill[skill.key] ?? 0,
      color: SKILL_COLORS[skill.key],
      percent: total > 0 ? ((bySkill[skill.key] ?? 0) / total) * 100 : 0
    }))
    .filter((slice) => slice.count > 0);
}

function DrainDiagnostics({ gdp, knowledge }) {
  const gdpKnown = gdp?.gdpPerCapita != null && gdp?.threshold != null;
  const knowKnown = knowledge?.ratio !== null && knowledge?.ratio !== undefined;
  if (!gdpKnown && !knowKnown && !knowledge?.isRisk) return null;
  const gdpRisk = Boolean(gdp?.isRisk);
  const knowRisk = Boolean(knowledge?.isRisk);
  const knowPct = knowKnown ? Math.round(knowledge.ratio * 100) : null;
  return (
    <div className="ks-people-diag-grid" aria-label="Provjera odliva mozgova">
      <div className={`ks-people-diag${gdpRisk ? ' is-bad' : ' is-good'}`}>
        <div className="ks-people-diag-head">
          <span>BDP prag (75%)</span>
          <strong>{gdpRisk ? '! Rizik' : gdpKnown ? 'U redu' : '—'}</strong>
        </div>
        <small>{gdpKnown ? `${formatEur(gdp.gdpPerCapita)} / prag ${formatEur(gdp.threshold)}` : 'Nema svjetskog prosjeka'}</small>
      </div>
      <div className={`ks-people-diag${knowRisk ? ' is-bad' : ' is-good'}`}>
        <div className="ks-people-diag-head">
          <span>Znanje prag (50%)</span>
          <strong>{knowRisk ? '! Rizik' : knowKnown ? 'U redu' : '—'}</strong>
        </div>
        <small>{knowKnown ? `${knowPct}% prosjeka${knowledge.rank ? ` · rang #${knowledge.rank}` : ''}` : 'Nema svjetskog prosjeka'}</small>
      </div>
    </div>
  );
}

function EducationDeskHistory({ history }) {
  if (!history.length) return null;
  const totalIn = history.reduce((sum, entry) => sum + entry.graduates + entry.immigrants, 0);
  const totalOut = history.reduce((sum, entry) => sum + entry.retirements + entry.emigrants, 0);
  const net = totalIn - totalOut;
  const peak = Math.max(1, ...history.map((entry) => Math.max(entry.graduates + entry.immigrants, entry.retirements + entry.emigrants)));
  const slot = 100 / Math.max(history.length, 6);
  const barWidth = Math.min(10, slot * 0.65);
  const startTurn = history[0].turnNumber;
  const endTurn = history[history.length - 1].turnNumber;

  return (
    <section className="ks-people-history">
      <div className="ks-people-subhead">
        <h4>Priliv i odliv inženjera po potezu</h4>
        <span className="ks-people-net">
          <em className="is-up">+{totalIn}</em> · <em className="is-down">−{totalOut}</em> · neto <strong>{net > 0 ? `+${net}` : net}</strong>
        </span>
      </div>
      <div className="ks-people-hist-legend">
        <span><i className="is-in" aria-hidden="true" />Priliv (diplomci + doselili)</span>
        <span><i className="is-out" aria-hidden="true" />Odliv (penzija + odselili)</span>
        <small>Potez {startTurn === endTurn ? startTurn : `${startTurn}–${endTurn}`}</small>
      </div>
      <svg className="ks-people-hist-svg" viewBox="0 0 100 60" preserveAspectRatio="xMidYMid meet" aria-label="Priliv i odliv inženjera po potezu">
        {history.map((entry, index) => {
          const inflow = ((entry.graduates + entry.immigrants) / peak) * 26;
          const outflow = ((entry.retirements + entry.emigrants) / peak) * 26;
          const x = index * slot + (slot - barWidth) / 2;
          return (
            <g key={entry.turnNumber}>
              <title>{`Potez ${entry.turnNumber}: +${entry.graduates} diplomaca, +${entry.immigrants} doselilo, −${entry.retirements} penzija, −${entry.emigrants} odselilo`}</title>
              <rect className="is-in" x={x} y={30 - inflow} width={barWidth} height={inflow} rx="0.6" />
              <rect className="is-out" x={x} y={30} width={barWidth} height={outflow} rx="0.6" />
            </g>
          );
        })}
        <line className="ks-people-hist-axis" x1="0" y1="30" x2="100" y2="30" />
      </svg>
    </section>
  );
}

// Pročišćeni izvještaj obrazovanja na Komandnom stolu bez dupliranih KPI kartica (REQ-SW-1333).
function StateEducationDeskReport({ education }) {
  if (!education) return null;
  const slices = buildSkillSlices(education.bySkill ?? {}, education.engineerCount);
  const history = education.history ?? [];
  const hasRisk = Boolean(education.gdp?.isRisk || education.knowledge?.isRisk);

  return (
    <div className="ks-people-education-report">
      <DrainDiagnostics gdp={education.gdp} knowledge={education.knowledge} />
      {hasRisk ? <p className="ks-people-drain-note">Inženjeri mogu otići u bogatije ili obrazovanije države dok je bar jedan pokazatelj ispod praga.</p> : null}

      <dl className="ks-people-facts-grid">
        <div className="ks-people-fact">
          <dt>Univerziteti</dt>
          <dd><strong>{education.universityCount}</strong>{education.closedUniversityCount > 0 ? <small className="is-bad">{education.closedUniversityCount} zatvoreno</small> : <small>svi aktivni</small>}</dd>
        </div>
        <div className="ks-people-fact">
          <dt>Održavanje</dt>
          <dd><strong className={education.upkeepPerTurn > 0 ? 'is-bad' : ''}>{education.upkeepPerTurn > 0 ? '−' : ''}{formatEur(education.upkeepPerTurn)}</strong><small>po potezu</small></dd>
        </div>
        <div className="ks-people-fact">
          <dt>Zaposleni inženjeri</dt>
          <dd><strong>{education.employedCount} / {education.engineerCount}</strong><small>{education.engineerCount > 0 ? `${Math.round((education.employedCount / education.engineerCount) * 100)}% angažovano` : 'nema inženjera'}</small></dd>
        </div>
        <div className="ks-people-fact">
          <dt>Strani / u inostranstvu</dt>
          <dd><strong>{education.foreignCount} / {education.abroadCount}</strong><small>u državi / van države</small></dd>
        </div>
      </dl>

      {education.engineerCount > 0 ? (
        <div className="ks-people-skills">
          <NationalityDonut slices={slices} centerValue={String(education.engineerCount)} centerLabel="inženjera" />
          <ul className="ks-people-skill-list">
            {slices.map((slice) => (
              <li key={slice.key}>
                <i style={{ background: slice.color }} aria-hidden="true" />
                <span>{slice.label}</span>
                <strong>{slice.count}</strong>
                <small>{Math.round(slice.percent)}%</small>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <StateKnowledgeDeskBlock knowledge={education.knowledge} />
      <EducationDeskHistory history={history} />
    </div>
  );
}

export default StateEducationDeskReport;
