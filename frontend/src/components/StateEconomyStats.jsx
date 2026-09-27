import { Link } from 'react-router-dom';
import {
  cityPath,
  formatPercent,
  formatPopulation,
  formatXp,
  resolveUnemploymentTone
} from '../utils/cityEconomyUi';
import { formatSignedPopulation, resolveChangeTone, resolveEmploymentShare } from '../utils/stateEconomyStatsUi';
import StateIncomeCard from './StateIncomeCard';

function StatePopulationCard({ simulationId, state }) {
  const employedShare = resolveEmploymentShare(state.employed, state.unemployed);
  return (
    <article className="state-stats-card">
      <header className="state-stats-card-head">
        <h3>Stanovnistvo</h3>
        <span className="muted-text">{state.cityCount} gradova · {Number(state.territoryKm2 ?? 0).toLocaleString('sr-RS')} km²</span>
      </header>
      <div className="state-stats-headline">
        <strong>{formatPopulation(state.population)}</strong>
        <span className={`state-stats-delta ${resolveChangeTone(state.lastChange)}`} title="Promena broja stanovnika u prethodnom potezu">
          {formatSignedPopulation(state.lastChange)} prethodni potez
        </span>
      </div>
      <div className="state-stats-bar" role="img" aria-label={`Zaposleno ${formatPercent(100 - state.unemploymentPercent)}`}>
        <span className="state-stats-bar-part employed" style={{ width: `${employedShare}%` }} />
      </div>
      <div className="state-stats-bar-caption">
        <span>{formatPopulation(state.employed)} zaposlenih</span>
        <span className={resolveUnemploymentTone(state.unemploymentPercent)}>
          {formatPercent(state.unemploymentPercent)} nezaposlenih ({formatPopulation(state.unemployed)})
        </span>
      </div>
      <dl className="state-stats-facts">
        <div>
          <dt>Glavni grad</dt>
          <dd>
            {state.capital ? <Link to={cityPath(simulationId, state.capital.id)}>{state.capital.name}</Link> : '-'}
            {state.capital ? <span className="muted-text"> · {formatPopulation(state.capital.population)}</span> : null}
          </dd>
        </div>
      </dl>
    </article>
  );
}

function factoryNoun(count) {
  const lastTwo = count % 100;
  const last = count % 10;
  return last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14) ? 'fabrike' : 'fabrika';
}

function StateIndustryCard({ state }) {
  return (
    <article className="state-stats-card">
      <header className="state-stats-card-head">
        <h3>Industrija</h3>
        {state.decliningFactoryCount > 0 ? (
          <span className="city-rank-badge warning">{state.decliningFactoryCount} pada nivo</span>
        ) : null}
      </header>
      <div className="state-stats-headline">
        <strong>{state.factoryCount}</strong>
        <span className="muted-text">{factoryNoun(state.factoryCount)} · ukupno {state.factoryLevelTotal ?? 0} nivoa</span>
      </div>
      <dl className="state-stats-facts">
        <div>
          <dt>Radna mesta</dt>
          <dd>{formatPopulation(state.jobCapacity)}</dd>
        </div>
        <div title="Fabrike bez ulaganja gube XP svakog poteza">
          <dt>Gubitak XP</dt>
          <dd className={state.factoryXpDecay > 0 ? 'negative' : ''}>-{formatXp(state.factoryXpDecay)} / potez</dd>
        </div>
      </dl>
    </article>
  );
}

function StateEconomyStats({ simulationId, state }) {
  return (
    <div className="state-stats-grid">
      <StatePopulationCard simulationId={simulationId} state={state} />
      <StateIncomeCard state={state} />
      <StateIndustryCard state={state} />
    </div>
  );
}

export default StateEconomyStats;
