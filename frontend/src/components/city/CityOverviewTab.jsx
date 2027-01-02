import { formatEur } from '../../utils/cityEconomyUi';
import { buildCityActions, buildCityIncome, buildCityProblems, buildUniversityOutcome } from '../../utils/cityOverviewUi';
import CityPopulationCard from '../CityPopulationCard';
import { GameButton } from '../ui';

// Pregled (REQ-SW-1582): šta grad donosi, šta ne valja i šta se može uraditi sada, pa stanovništvo.
function CityOverviewTab({ city, universities, costs, universityCosts, hasBirthScheme, onOpenTab }) {
  const income = buildCityIncome(city);
  const outcome = buildUniversityOutcome(universities);
  const problems = buildCityProblems(city, universities);
  const actions = buildCityActions({ city, universities, costs, universityCosts, hasBirthScheme });
  const open = (action) => onOpenTab(action.tab, action.params);
  const hasPriority = problems.length > 0;

  return (
    <div className="ks-city-overview">
      <section className="ks-plate ks-city-gives" aria-labelledby="city-gives-title" tabIndex={0}>
        <h2 id="city-gives-title">Grad donosi</h2>
        <p className={`ks-city-figure${income.isReduced ? ' is-bad' : ''}`}><span>Prihod / potez</span><strong>{income.total}</strong></p>
        <dl className="ks-city-rows">
          {income.rows.map((row) => <div key={row.key}><dt>{row.label}</dt><dd>{row.value}</dd></div>)}
        </dl>
        {outcome ? (
          <dl className="ks-city-rows">
            <div><dt>Diplomci</dt><dd>{outcome.graduates}</dd></div>
            <div><dt>Održavanje univerziteta / potez</dt><dd className={outcome.upkeep > 0 ? 'negative' : ''}>{outcome.upkeep ? '−' : ''}{formatEur(outcome.upkeep)}</dd></div>
          </dl>
        ) : null}
      </section>

      <section className="ks-plate ks-city-todo" aria-labelledby="city-todo-title" tabIndex={0}>
        <h2 id="city-todo-title">Traži pažnju</h2>
        {hasPriority ? (
          <ul className="ks-city-problems">
            {problems.map((problem, index) => (
              <li key={problem.key}>
                <div><strong>{problem.title}</strong><span>{problem.text}</span></div>
                <GameButton size="small" variant={index === 0 ? 'primary' : 'secondary'} onClick={() => open(problem.action)}>
                  {problem.action.label}
                </GameButton>
              </li>
            ))}
          </ul>
        ) : <p className="ui-muted">Ništa ne traži pažnju.</p>}
        <h2>Šta možeš sada</h2>
        <div className="ks-city-actions">
          {actions.map((action, index) => (
            <GameButton key={action.key} variant={!hasPriority && index === 0 ? 'primary' : 'secondary'} onClick={() => open(action)}>
              {action.label}{action.cost ? ` · ${action.cost}` : ''}
            </GameButton>
          ))}
        </div>
      </section>

      <section className="ks-plate ks-city-people" aria-labelledby="city-people-title" tabIndex={0}>
        <h2 id="city-people-title">Stanovništvo</h2>
        <CityPopulationCard city={city} />
        <GameButton onClick={() => onOpenTab('population')}>Sastav i kretanje</GameButton>
      </section>
    </div>
  );
}

export default CityOverviewTab;
