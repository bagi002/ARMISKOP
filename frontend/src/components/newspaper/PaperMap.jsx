import { useId, useMemo } from 'react';
import { spanWidth } from '../../utils/newspaper/paperLayout';
import { fitFrame, layoutMapLabels, newsMapGeometry } from '../../utils/newspaper/paperMap';
import { usePaper } from './PaperContext';

// Prve četiri istaknute države razlikuju se šrafurom, ne bojom.
const HATCHES = [[45, 5], [135, 5], [0, 5], [90, 5]];

// Karta štampana mastilom; crvena je samo za zemljište koje je promijenilo vlasnika. Konfederacija ima deblju spoljnu granicu,
// a njene članice tanku i isprekidanu (REQ-SW-1426).
function PaperMap({ picture, height, span = 1 }) {
  const patternId = useId().replaceAll(':', '');
  const { layout } = usePaper();
  const { news, frame, stateIds, cityIds, openIds } = picture;
  const width = layout ? spanWidth(layout, span) : 240;
  const { view, scale, labels, cities } = useMemo(() => {
    const fitted = fitFrame(frame, height / width);
    const unit = fitted.width / width;
    return { view: fitted, scale: unit, ...layoutMapLabels(news, fitted, { stateIds, cityIds, openIds, scale: unit }) };
  }, [cityIds, frame, height, news, openIds, stateIds, width]);
  const geometry = newsMapGeometry(news);
  const isUnion = (id) => news.confederations.has(id);
  // Cijela konfederacija se šrafira prva, pa članica iz iste vijesti dobija svoju šrafuru preko nje.
  const hatched = [...stateIds].sort((a, b) => Number(isUnion(b)) - Number(isUnion(a)));
  const regionsOf = (id) => (isUnion(id) ? [geometry.unions[String(id)]] : [id, ...(news.former.get(id) ?? [])].map((state) => geometry.regions[String(state)])).filter(Boolean);
  const borderClass = (id) => `paper-map-border${stateIds.includes(id) ? ' is-main' : news.confederationOf.has(id) ? ' is-member' : ''}`;

  return (
    <svg className="paper-map" viewBox={`${view.x} ${view.y} ${view.width} ${view.height}`} role="img" aria-label={picture.caption}>
      <defs>
        {stateIds.map((id, index) => (
          <pattern key={id} id={`${patternId}-${id}`} width={HATCHES[index % 4][1] * scale} height={HATCHES[index % 4][1] * scale}
            patternUnits="userSpaceOnUse" patternTransform={`rotate(${HATCHES[index % 4][0]})`}>
            <line className="paper-map-hatch" x1="0" y1="0" x2="0" y2={HATCHES[index % 4][1] * scale} strokeWidth={1.7 * scale} />
          </pattern>
        ))}
      </defs>
      <path className="paper-map-land" d={geometry.silhouette} />
      {hatched.map((id) => regionsOf(id).map((d, index) => (
        <g key={`${id}-${index}`}>
          {news.confederationOf.has(id) ? <path className="paper-map-land" d={d} /> : null}
          <path d={d} fill={`url(#${patternId}-${id})`} />
        </g>
      )))}
      {geometry.changed ? <path className="paper-map-changed" d={geometry.changed} /> : null}
      {Object.entries(geometry.regions).map(([id, d]) => (
        <path key={id} className={borderClass(Number(id))} d={d} vectorEffect="non-scaling-stroke" />
      ))}
      <path className="paper-map-coast" d={geometry.silhouette} vectorEffect="non-scaling-stroke" />
      {[...news.confederations.keys()].map((id) => <path key={id} className="paper-map-border is-union" d={geometry.unions[String(id)]} vectorEffect="non-scaling-stroke" />)}
      <g fontSize={13 * scale} strokeWidth={4 * scale}>
        {labels.map((label) => (
          <text key={label.id} className={`paper-map-label${label.isMain || label.isUnion ? ' is-main' : ''}`} x={label.x} y={label.y} dy="0.35em">{label.name}</text>
        ))}
        {cities.map((city) => (
          <g key={city.id} className="paper-map-city">
            <circle cx={city.x} cy={city.y} r={3.4 * scale} />
            <text className="paper-map-label" x={city.x} y={city.y - 11 * scale} dy="0.35em">{city.name}</text>
          </g>
        ))}
      </g>
    </svg>
  );
}

export default PaperMap;
