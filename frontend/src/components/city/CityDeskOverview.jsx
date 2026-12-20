import { buildCityKpis } from '../../utils/cityPageUi';
import { toStatTiles } from '../../utils/dossierUi';
import { GameButton, StatTile } from '../ui';

const OVERVIEW_METRICS = new Set(['population', 'unemployment', 'income']);

function CityDeskOverview({ city, population, services, onOpenTab }) {
  const metrics = toStatTiles(buildCityKpis(city)).filter(({ key }) => OVERVIEW_METRICS.has(key));
  const atRisk = city.factories.find((factory) => factory.dropsNextTurn);
  return (
    <div className="ks-city-overview">
      <section className="ks-city-metrics" aria-label="Pokazatelji grada">
        {metrics.map(({ key, ...metric }) => <StatTile key={key} {...metric} />)}
      </section>
      <div className="ks-city-overview-work">
        <section className="ks-plate ks-city-demographics" aria-label="Stanovništvo i radna mjesta" tabIndex={0}>
          {population}
        </section>
        <section className="ks-plate ks-city-services" aria-labelledby="city-services-title" tabIndex={0}>
          <h2 id="city-services-title">Upravljanje gradom</h2>
          {atRisk ? (
            <div className="ks-city-priority">
              <div><strong>{atRisk.name}</strong><span>Pada nivo sljedećeg poteza</span></div>
              <GameButton size="small" variant="primary" onClick={() => onOpenTab('factories', atRisk.id)}>Otvori fabriku</GameButton>
            </div>
          ) : null}
          <ul>
            {services.map(({ key, title, count, facts, warning, warningCount, actionLabel }) => (
              <li key={key}>
                <div className="ks-city-service-head">
                  <h3>{title}</h3>
                  {count !== null ? <span aria-label={`${title}: ${count}`}>{count}</span> : null}
                </div>
                <dl>
                  {facts.map(({ label, value, tone }) => (
                    <div key={label}><dt>{label}</dt><dd className={tone}>{value}</dd></div>
                  ))}
                </dl>
                {warning && (key !== 'factories' || !atRisk || warningCount > 1)
                  ? <p className="ks-city-service-warning">{warning}</p> : null}
                <GameButton size="small" onClick={() => onOpenTab(key)}>{actionLabel}</GameButton>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

export default CityDeskOverview;
