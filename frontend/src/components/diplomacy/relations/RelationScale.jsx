import { RELATION_MAX, RELATION_MIN } from '../../../../../shared/diplomacy/index.js';
import { buildRelationScale } from '../../../utils/relationScaleUi';

const at = (x) => ({ left: `${x}%` });

// Skala od −100 do +100 preko cijele širine dosijea (REQ-SW-1450): puni znak je sada, prazan je sljedeći potez.
// Vrijednost, nivo i rastojanje do susjednih nivoa pišu i tekstom.
function RelationScale({ row }) {
  const { bands, ticks, now, forecast, label, distance } = buildRelationScale(row);
  return (
    <div className="ks-scale">
      <div className="ks-scale-plot" role="meter" aria-label={`Odnos sa državom ${row.name}`} aria-valuemin={RELATION_MIN} aria-valuemax={RELATION_MAX}
        aria-valuenow={now.value} aria-valuetext={label}>
        <div className="ks-scale-bands">
          {bands.map((band) => (
            <span key={band.key} className={`is-${band.tone}${band.label === now.level ? ' is-current' : ''}`} style={{ width: `${band.width}%` }}>{band.label}</span>
          ))}
        </div>
        {forecast ? <i className="is-next" style={at(forecast.x)} /> : null}
        <i style={at(now.x)} />
        <div className="ks-scale-ticks">{ticks.map((tick) => <span key={tick.value} style={at(tick.x)}>{tick.text}</span>)}</div>
      </div>
      <p className="ks-scale-key" aria-hidden="true">
        <span><i />Sada <b>{now.text}</b></span>
        {forecast ? <span><i className="is-next" />Sljedeći potez <b>{forecast.text}</b></span> : null}
      </p>
      <p>{distance.map((part) => part.text).join(' ')} O sporazumu odlučuje njihova vlada, tačnog praga nema.</p>
    </div>
  );
}

export default RelationScale;
