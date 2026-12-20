import { useEffect, useRef, useState } from 'react';
import StateMiniMap from '../map/StateMiniMap';
import { fitHeadquartersMap, layoutHeadquartersCities } from '../../utils/headquartersMapUi';

function HeadquartersMap({ mini, stateColor, label }) {
  const frame = useRef(null);
  const [size, setSize] = useState(null);
  useEffect(() => {
    if (typeof ResizeObserver !== 'function' || !frame.current) return undefined;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width && height) setSize({ width, height });
    });
    observer.observe(frame.current);
    return () => observer.disconnect();
  }, []);

  const box = fitHeadquartersMap(mini.viewBox, size ? size.width / size.height : null);
  const units = size ? box.width / size.width : Math.max(box.width, box.height) / 500;
  const { markers, labels } = layoutHeadquartersCities(mini.cities, box, units);
  return (
    <div className="hq-map-frame" ref={frame}>
      <StateMiniMap mini={mini} stateColor={stateColor} label={label} viewBox={box} water={mini.water}
        renderCities={() => (
          <g className="hq-map-cities">
            {markers.map((city) => {
              const radius = (city.isCapital ? 5 : city.isMine ? 2.5 : 2) * units;
              return (
                <g key={city.id} className={city.isCapital ? 'hq-map-capital' : 'hq-map-city'}>
                  {city.isCapital ? (
                    <path d={`M${city.x},${city.y - radius}l${radius},${radius}l${-radius},${radius}l${-radius},${-radius}Z`}
                      vectorEffect="non-scaling-stroke"><title>{city.name}</title></path>
                  ) : <circle cx={city.x} cy={city.y} r={radius} vectorEffect="non-scaling-stroke"><title>{city.name}</title></circle>}
                </g>
              );
            })}
            {labels.map((city) => (
              <text key={city.id} x={city.x} y={city.y} textAnchor={city.end ? 'end' : 'start'} dominantBaseline="central"
                fontSize={14 * units} vectorEffect="non-scaling-stroke" aria-hidden="true">{city.label}</text>
            ))}
          </g>
        )} />
    </div>
  );
}

export default HeadquartersMap;
