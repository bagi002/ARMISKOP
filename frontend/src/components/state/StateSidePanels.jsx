import { Link } from 'react-router-dom';
import { cityPath, formatPercent, formatPopulation } from '../../utils/cityEconomyUi';
import { formatShare, resolveEmploymentShare } from '../../utils/stateEconomyStatsUi';
import { formatGdpPerCapita } from '../../utils/stateGdpUi';
import NationalityCard from '../NationalityCard';
import DashCard from './DashCard';

function Fact({ label, children, tone = '', title }) {
  return <div title={title}><dt>{label}</dt><dd className={tone}>{children}</dd></div>;
}

function GdpFact({ gdp }) {
  if (!gdp || gdp.gdpPerCapita === null || !gdp.worldGdpPerCapita) return <Fact label="BDP po stanovniku">-</Fact>;
  const ratio = (gdp.gdpPerCapita / gdp.worldGdpPerCapita) * 100;
  return (
    <Fact label="BDP po stanovniku" tone={ratio < 75 ? 'negative' : ''} title={`Svjetski prosjek ${formatGdpPerCapita(gdp.worldGdpPerCapita)}`}>
      {formatGdpPerCapita(gdp.gdpPerCapita)} <small className="ui-muted">({formatShare(ratio)} svijeta)</small>
    </Fact>
  );
}

// Zaposlenost, BDP po stanovniku, glavni grad i sastav stanovnistva po nacionalnosti.
function StatePeoplePanel({ simulationId, state, nationalities, gdp, embedded = false }) {
  const employedShare = resolveEmploymentShare(state.employed, state.unemployed);
  const freeJobs = Math.max(0, Number(state.jobCapacity ?? 0) - Number(state.employed ?? 0));
  const content = (
    <>
      <div className="state-stats-bar" role="img" aria-label={`Zaposleno ${formatPercent(employedShare)}`}>
        <span className="state-stats-bar-part employed" style={{ width: `${employedShare}%` }} />
      </div>
      <dl className="dash-facts">
        <Fact label="Zaposleni">{formatPopulation(state.employed)}</Fact>
        <Fact label="Bez posla" tone={state.unemploymentPercent > 25 ? 'negative' : ''}>{formatPopulation(state.unemployed)}</Fact>
        <Fact label="Slobodna mjesta" tone={freeJobs === 0 && state.unemployed > 0 ? 'negative' : ''}>{formatPopulation(freeJobs)}</Fact>
        <GdpFact gdp={gdp} />
        <Fact label="Glavni grad">
          {state.capital ? <Link to={cityPath(simulationId, state.capital.id)}>{state.capital.name}</Link> : '-'}
        </Fact>
      </dl>
      <NationalityCard variant="embedded" nationalities={nationalities} homeLabel="domaći" />
    </>
  );
  return embedded ? content : <DashCard title="Stanovništvo" meta={`${formatPopulation(state.population)} stanovnika`}>{content}</DashCard>;
}

export { StatePeoplePanel };
