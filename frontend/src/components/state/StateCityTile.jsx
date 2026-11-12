import { forwardRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCityLink } from '../../context/ConfederationViewContext';
import { formatEur, formatInfrastructure, formatPercent, formatPopulation, resolveUnemploymentTone } from '../../utils/cityEconomyUi';
import { formatSignedPopulation, resolveChangeTone } from '../../utils/stateEconomyStatsUi';

// Kartica grada: velicina prema najvecem gradu, nezaposlenost, fabrike i prihod; klik otvara grad (REQ-SW-259).
const StateCityTile = forwardRef(function StateCityTile({ simulationId, city, largestPopulation, canOpen, isHighlighted, showState }, ref) {
  const navigate = useNavigate();
  const { cityHref } = useCityLink();
  const sizePercent = largestPopulation > 0 ? (city.population / largestPopulation) * 100 : 0;
  const open = () => { if (canOpen) navigate(cityHref(simulationId, city.id)); };
  const classes = ['state-city-tile', city.isCapital ? 'capital' : '', city.isOccupied ? 'occupied' : '', isHighlighted ? 'highlighted' : '', canOpen ? '' : 'locked'];

  return (
    <article
      ref={ref}
      className={classes.filter(Boolean).join(' ')}
      tabIndex={canOpen ? 0 : -1}
      role={canOpen ? 'link' : undefined}
      aria-label={`${city.name}, ${formatPopulation(city.population)} stanovnika`}
      title={canOpen ? `Otvori ${city.name}` : 'Upravlja drugi igrac'}
      onClick={open}
      onKeyDown={(event) => { if (event.key === 'Enter') open(); }}
    >
      <header className="state-city-tile-head">
        <span className="state-city-tile-name">
          {city.isCapital ? <span className="state-city-star" aria-label="Glavni grad">★</span> : null}
          {!city.isCapital && city.isMemberCapital ? <span className="state-city-star" aria-label="Glavni grad republike" title="Glavni grad republike">☆</span> : null}
          <strong>{city.name}</strong>
        </span>
        {isHighlighted ? <span className="state-city-flag">odavde ste dosli</span> : null}
        {city.isOccupied ? <span className="state-city-flag bad">okupiran</span> : null}
      </header>
      {showState ? (
        <span className="state-city-tile-state">
          <span className="map-legend-swatch" style={{ background: city.stateColor ?? 'var(--border)' }} />
          {city.stateName}
        </span>
      ) : null}
      <div className="state-city-tile-pop">
        <span className="state-city-tile-pop-value">{formatPopulation(city.population)}</span>
        <span className={`state-city-tile-change ${resolveChangeTone(city.lastChange)}`}>{formatSignedPopulation(city.lastChange)}</span>
      </div>
      <span className="state-city-tile-size" title={`${Math.round(sizePercent)}% najveceg grada`}><span style={{ width: `${sizePercent}%` }} /></span>
      <dl className="state-city-tile-facts">
        <div>
          <dt>Nezaposlenost</dt>
          <dd className={resolveUnemploymentTone(city.unemploymentPercent)}>{formatPercent(city.unemploymentPercent)}</dd>
        </div>
        <div><dt>Infrastruktura</dt><dd>{formatInfrastructure(city.infrastructure)}</dd></div>
        <div>
          <dt>Fabrike</dt>
          <dd className={city.decliningFactoryCount > 0 ? 'negative' : ''} title={city.decliningFactoryCount > 0 ? `${city.decliningFactoryCount} pada nivo` : undefined}>
            {city.factoryCount}{city.factoryCount > 0 ? <small> · nv. {city.factoryLevelTotal}</small> : null}
          </dd>
        </div>
        <div><dt>Prihod</dt><dd>{formatEur(city.projectedIncome)}</dd></div>
      </dl>
    </article>
  );
});

export default StateCityTile;
