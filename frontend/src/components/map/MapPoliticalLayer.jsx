import { readableTextColor } from '../../utils/mapEngine.js';
import { resolveLabelFontSize } from '../../utils/mapLabelSizing.js';
import { resolveStateLabelPosition } from '../../utils/mapLabelAvoidance.js';

// Kopno, drzave, srafura, isticanje i imena. Linije ne menjaju debljinu pri zumu.
// labelObstacles (opciono) su zone gradova koje ime drzave zaobilazi.
function MapPoliticalLayer({
  silhouette,
  paths,
  labels,
  hatchPaths = [],
  colorOf,
  nameOf,
  highlightKey = null,
  onHover = null,
  showLabels = true,
  dimmed = null,
  unitsPerPixel = null,
  labelObstacles = null
}) {
  const owners = Object.keys(paths);

  return (
    <g className="map-political-layer">
      <path d={silhouette} className="map-shelf" />
      <path d={silhouette} className="map-coast-glow" />
      {owners.map((owner) => (
        <path
          key={owner}
          data-owner={owner}
          d={paths[owner]}
          fill={colorOf(owner)}
          fillRule="evenodd"
          className={`map-state-shape ${dimmed?.(owner) ? 'dimmed' : ''}`}
          onPointerEnter={onHover ? () => onHover(owner) : undefined}
          onPointerLeave={onHover ? () => onHover(null) : undefined}
        />
      ))}
      {hatchPaths.map((hatch) => (
        <path key={hatch.id} d={hatch.d} fill={`url(#${hatch.patternId})`} fillRule="evenodd" className="map-hatch-shape" />
      ))}
      {owners.map((owner) => (
        <path key={`border-${owner}`} d={paths[owner]} className="map-state-border" fillRule="evenodd" />
      ))}
      <path d={silhouette} className="map-coastline" />
      {highlightKey && paths[highlightKey] ? (
        <path d={paths[highlightKey]} className="map-state-highlight" fillRule="evenodd" />
      ) : null}
      {showLabels
        ? owners.filter((owner) => labels[owner]).map((owner) => {
          const label = labels[owner];
          const name = nameOf(owner);
          const fontSize = resolveLabelFontSize(label, name, unitsPerPixel)
            ?? (owner === highlightKey && unitsPerPixel ? 11 * unitsPerPixel : null);
          if (!fontSize) return null;
          const textColor = readableTextColor(colorOf(owner));
          const position = resolveStateLabelPosition(label, name, fontSize, labelObstacles);
          return (
            <text
              key={`label-${owner}`}
              x={position.x}
              y={position.y}
              fontSize={fontSize}
              className={`map-state-label ${dimmed?.(owner) ? 'dimmed' : ''}`}
              fill={textColor}
              stroke={textColor === '#ffffff' ? 'rgba(0,0,0,0.45)' : 'rgba(255,255,255,0.45)'}
            >
              {name}
            </text>
          );
        })
        : null}
    </g>
  );
}

export default MapPoliticalLayer;
