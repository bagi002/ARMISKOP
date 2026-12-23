import { forwardRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FillBar, GameButton } from '../ui';
import { useCityLink } from '../../context/ConfederationViewContext';
import { formatEur, formatInfrastructure, formatPercent, formatPopulation, resolveUnemploymentTone } from '../../utils/cityEconomyUi';
import { formatSignedPopulation, resolveChangeTone } from '../../utils/stateEconomyStatsUi';

function employmentRatio(city) {
  const employed = Math.max(0, Number(city.employed ?? 0));
  const unemployed = Math.max(0, Number(city.unemployed ?? 0));
  const workforce = employed + unemployed;
  return workforce > 0 ? employed / workforce : null;
}

function infrastructureRatio(city) {
  const value = Math.max(0, Number(city.infrastructure ?? 0));
  const max = Math.max(0, Number(city.maxInfrastructureInSimulation ?? 0));
  if (max <= 0) return value > 0 ? 1 : 0;
  return Math.min(1, value / max);
}

// Kartica grada: zaposlenost i infrastruktura kao trake, univerziteti kao fabrike (REQ-SW-259).
const StateCityTile = forwardRef(function StateCityTile({ simulationId, city, largestPopulation, canOpen, isHighlighted, showState, onChangeCapital, isBusy }, ref) {
  const navigate = useNavigate();
  const { cityHref } = useCityLink();
  const href = cityHref(simulationId, city.id, city.stateId);
  const sizePercent = largestPopulation > 0 ? (city.population / largestPopulation) * 100 : 0;
  const classes = ['state-city-tile', city.isCapital ? 'capital' : '', city.isOccupied ? 'occupied' : '', isHighlighted ? 'highlighted' : '', canOpen ? 'openable' : 'locked'];
  const jobs = employmentRatio(city);
  const infra = infrastructureRatio(city);
  const universityCount = Number(city.universityCount ?? 0);
  const universityLevelTotal = Number(city.universityLevelTotal ?? 0);

  const openCity = () => {
    if (canOpen) navigate(href);
  };

  return (
    <article
      ref={ref}
      className={classes.filter(Boolean).join(' ')}
      aria-label={`${city.name}, ${formatPopulation(city.population)} stanovnika`}
      title={canOpen ? `Otvori ${city.name}` : 'Tuđa država'}
      role={canOpen ? 'link' : undefined}
      tabIndex={canOpen ? 0 : undefined}
      onClick={canOpen ? openCity : undefined}
      onKeyDown={canOpen ? (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          openCity();
        }
      } : undefined}
    >
      <header className="state-city-tile-head">
        <span className="state-city-tile-name">
          {city.isCapital ? <span className="state-city-star" aria-label="Glavni grad">★</span> : null}
          {!city.isCapital && city.isMemberCapital ? <span className="state-city-star" aria-label="Glavni grad republike" title="Glavni grad republike">☆</span> : null}
          <strong>{canOpen ? <Link to={href} onClick={(event) => event.stopPropagation()}>{city.name}</Link> : city.name}</strong>
        </span>
        {isHighlighted ? <span className="state-city-flag">odavde ste došli</span> : null}
        {city.isOccupied ? <span className="state-city-flag bad">okupiran</span> : null}
      </header>
      {showState ? (
        <span className="state-city-tile-state">
          <span className="map-legend-swatch" style={{ background: city.stateColor ?? 'var(--ui-forest)' }} />
          {city.stateName}
        </span>
      ) : null}
      <div className="state-city-tile-pop">
        <span className="state-city-tile-pop-value">{formatPopulation(city.population)}</span>
        <span className={`state-city-tile-change ${resolveChangeTone(city.lastChange)}`}>{formatSignedPopulation(city.lastChange)}</span>
      </div>
      <span className="state-city-tile-size" title={`${Math.round(sizePercent)}% najvećeg grada`}><span style={{ width: `${sizePercent}%` }} /></span>

      <div className="state-city-tile-bars">
        <label>
          Zaposlenost {jobs === null ? '—' : `${Math.round(jobs * 100)}%`}
          <FillBar motionKey={`posao:${city.id}`} ratio={jobs} label="Zaposlenost" tone={jobs !== null && jobs < 0.7 ? 'warn' : ''} />
        </label>
        <label>
          Infrastruktura {formatInfrastructure(city.infrastructure)}
          <FillBar motionKey={`infrastruktura:${city.id}`} ratio={infra} label="Infrastruktura" />
        </label>
      </div>

      <dl className="state-city-tile-facts">
        <div>
          <dt>Nezaposlenost</dt>
          <dd className={resolveUnemploymentTone(city.unemploymentPercent)}>{formatPercent(city.unemploymentPercent)}</dd>
        </div>
        <div>
          <dt>Fabrike</dt>
          <dd className={city.decliningFactoryCount > 0 ? 'negative' : ''} title={city.decliningFactoryCount > 0 ? `${city.decliningFactoryCount} pada nivo` : undefined}>
            {city.factoryCount}{city.factoryCount > 0 ? <small> · nv. {city.factoryLevelTotal}</small> : null}
          </dd>
        </div>
        <div>
          <dt>Univerziteti</dt>
          <dd>
            {universityCount}{universityCount > 0 ? <small> · nv. {universityLevelTotal}</small> : null}
          </dd>
        </div>
        <div><dt>Prihod</dt><dd>{formatEur(city.projectedIncome)}</dd></div>
      </dl>
      {onChangeCapital ? (
        <GameButton
          size="small"
          variant="ghost"
          disabled={isBusy}
          onClick={(event) => {
            event.stopPropagation();
            onChangeCapital(city);
          }}
        >
          Proglasi glavnim gradom
        </GameButton>
      ) : null}
    </article>
  );
});

export default StateCityTile;
