import { formatPercent, formatPopulation } from '../../utils/cityEconomyUi';
import { formatShare, resolveEmploymentShare } from '../../utils/stateEconomyStatsUi';
import { formatGdpPerCapita } from '../../utils/stateGdpUi';
import NationalityCard from '../NationalityCard';
import StatePeopleCitiesTable from './StatePeopleCitiesTable';

function PeopleFact({ label, value, detail, tone = '', title }) {
  return (
    <div className={`ks-people-fact${tone ? ` is-${tone}` : ''}`} title={title}>
      <dt>{label}</dt>
      <dd>
        <strong>{value}</strong>
        {detail ? <small>{detail}</small> : null}
      </dd>
    </div>
  );
}

function buildGdpDisplay(gdp) {
  if (!gdp || gdp.gdpPerCapita === null || !gdp.worldGdpPerCapita) {
    return { value: '—', detail: 'nema svjetskog prosjeka', tone: '', title: undefined };
  }
  const ratio = (gdp.gdpPerCapita / gdp.worldGdpPerCapita) * 100;
  return {
    value: formatGdpPerCapita(gdp.gdpPerCapita),
    detail: `${formatShare(ratio)} svijeta`,
    tone: ratio < 75 ? 'bad' : '',
    title: `Svjetski prosjek ${formatGdpPerCapita(gdp.worldGdpPerCapita)}`
  };
}

// Sadržaj ploče Stanovništvo na Komandnom stolu: zaposlenost, 2×2 činjenice, nacionalnosti i gradovi (REQ-SW-1333).
function StatePeoplePopulationBody({
  simulationId, state, nationalities, gdp, cities, cityHref, canOpenCity, returnTo, selectedUniversityCityId, onSelectUniversityCity
}) {
  const employedShare = resolveEmploymentShare(state.employed, state.unemployed);
  const workforce = Number(state.employed ?? 0) + Number(state.unemployed ?? 0);
  const unemployedShare = workforce > 0 ? 100 - employedShare : 0;
  const freeJobs = Math.max(0, Number(state.jobCapacity ?? 0) - Number(state.employed ?? 0));
  const gdpInfo = buildGdpDisplay(gdp);

  return (
    <div className="ks-people-pop-body">
      <div className="ks-people-employment">
        <div className="ks-people-emp-head">
          <span>Zaposleno <strong>{formatPercent(employedShare, 1)}</strong></span>
          <span className={unemployedShare > 25 ? 'is-bad' : 'ks-tone-quiet'}>
            Bez posla <strong>{formatPercent(unemployedShare, 1)}</strong>
          </span>
        </div>
        <div className="ks-people-emp-bar" role="img" aria-label={`Zaposleno ${formatPercent(employedShare)}`}>
          <span className="is-employed" style={{ width: `${Math.min(100, Math.max(0, employedShare))}%` }} />
          {unemployedShare > 0 ? <span className="is-unemployed" style={{ width: `${Math.min(100, Math.max(0, unemployedShare))}%` }} /> : null}
        </div>
      </div>

      <dl className="ks-people-facts-grid">
        <PeopleFact label="Zaposleni" value={formatPopulation(state.employed)} detail={workforce > 0 ? `${formatPercent(employedShare, 0)} radne snage` : undefined} />
        <PeopleFact label="Bez posla" value={formatPopulation(state.unemployed)}
          detail={state.unemploymentPercent > 25 ? 'Visok rizik iseljavanja' : undefined}
          tone={state.unemploymentPercent > 25 ? 'bad' : ''} />
        <PeopleFact label="Slobodna mjesta" value={formatPopulation(freeJobs)}
          detail={freeJobs === 0 && state.unemployed > 0 ? 'Potrebna nova radna mjesta' : `kapacitet ${formatPopulation(state.jobCapacity ?? 0)}`}
          tone={freeJobs === 0 && state.unemployed > 0 ? 'bad' : ''} />
        <PeopleFact label="BDP po stanovniku" value={gdpInfo.value} detail={gdpInfo.detail} tone={gdpInfo.tone} title={gdpInfo.title} />
      </dl>

      <NationalityCard variant="embedded" nationalities={nationalities} homeLabel="domaći" />

      <StatePeopleCitiesTable
        simulationId={simulationId}
        cities={cities}
        cityHref={cityHref}
        canOpenCity={canOpenCity}
        returnTo={returnTo}
        selectedUniversityCityId={selectedUniversityCityId}
        onSelectUniversityCity={onSelectUniversityCity}
      />
    </div>
  );
}

export default StatePeoplePopulationBody;
