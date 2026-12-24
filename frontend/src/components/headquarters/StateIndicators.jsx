import { Link } from 'react-router-dom';
import useRetryableRecord from '../../hooks/useRetryableRecord';
import { screenRecords } from '../../utils/screenRecords';
import { buildStateIndicators } from '../../utils/stateIndicatorsUi';
import { buildSparkline } from '../../utils/stateTrendsUi';
import { ViewState } from '../ui';

function IndicatorLine({ values, tone }) {
  const line = values.length > 1 ? buildSparkline(values, 72, 24) : null;
  return line ? (
    <svg className={`ks-hq-line is-${tone}`} viewBox="0 0 72 24" aria-hidden="true">
      <polyline points={line.points} fill="none" />
      <circle cx={line.last[0]} cy={line.last[1]} r="2.2" />
    </svg>
  ) : null;
}

function Indicator({ tile, isCompact }) {
  const name = `${tile.label}: ${tile.value}, ${tile.hint}`;
  return (
    <li>
      <Link to={tile.to} title={isCompact ? name : undefined} aria-label={name}>
        <span>{isCompact ? tile.shortLabel : tile.label}</span>
        <strong>{isCompact ? tile.short : tile.value}{isCompact && tile.arrow ? <em className={`is-${tile.tone}`}> {tile.arrow}</em> : null}</strong>
        {isCompact ? null : <><IndicatorLine values={tile.points} tone={tile.tone} /><em className={`is-${tile.tone}`}>{tile.hint}</em></>}
      </Link>
    </li>
  );
}

// „Stanje države“ ispod spiska zadataka (REQ-SW-1445): četiri pokazatelja; sa mnogo zadataka su jedan red.
function StateIndicators({ simulationId, stateId, isCompact }) {
  const { record, error, isLoading, reload } = useRetryableRecord(screenRecords.indicators(simulationId, stateId));
  const view = record ? buildStateIndicators(record, { simulationId, stateId }) : null;
  return (
    <section className={`ks-plate ks-hq-state${isCompact ? ' is-compact' : ''}`} aria-label="Stanje države">
      <header className="ks-hq-panel-head">
        <h2>Stanje države</h2>
        {view ? <Link to={view.territory.to} aria-label={`Teritorija: ${view.territory.value}, ${view.territory.hint}`}>
          {view.territory.value} <em className={`is-${view.territory.tone}`}>{view.territory.hint}</em></Link> : null}
      </header>
      <ViewState isLoading={isLoading} error={error?.message ?? ''} hasData={Boolean(view)} onRetry={reload}
        errorTitle="Pokazatelji nisu učitani" loadingMessage="Učitavanje pokazatelja…">
        {() => <ul className="ks-hq-indicators">{view.tiles.map((tile) => <Indicator key={tile.key} tile={tile} isCompact={isCompact} />)}</ul>}
      </ViewState>
    </section>
  );
}

export default StateIndicators;
