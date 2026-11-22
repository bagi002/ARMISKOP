import { useMemo } from 'react';
import { buildUnitSymbol } from '../../utils/mapEngine.js';

// NATO oznaka jedinice kao SVG (REQ-SW-334); geometrija je ista kao na Canvas mapi.
const SIZE_OPTIONS = Object.freeze({
  sm: { width: 26, showNumber: false, showFill: false },
  md: { width: 38, showNumber: true, showFill: false },
  lg: { width: 58, showNumber: true, showFill: true }
});

function renderItem(item, index) {
  const common = {
    opacity: item.opacity ?? undefined,
    fill: item.fill ?? 'none',
    stroke: item.stroke ?? undefined,
    strokeWidth: item.stroke ? item.width : undefined,
    strokeDasharray: item.dash ? item.dash.join(' ') : undefined,
    strokeLinecap: item.stroke ? 'round' : undefined,
    strokeLinejoin: item.stroke ? 'round' : undefined
  };
  switch (item.kind) {
    case 'rect':
      return <rect key={index} {...common} x={item.x} y={item.y} width={item.w} height={item.h} rx={item.rx || undefined} />;
    case 'line':
      return <line key={index} {...common} x1={item.x1} y1={item.y1} x2={item.x2} y2={item.y2} />;
    case 'ellipse':
      return <ellipse key={index} {...common} cx={item.cx} cy={item.cy} rx={item.rx} ry={item.ry} />;
    case 'circle':
      return <circle key={index} {...common} cx={item.cx} cy={item.cy} r={item.r} />;
    case 'path':
      return <path key={index} {...common} d={item.d} />;
    case 'text':
      return (
        <text key={index} x={item.x} y={item.y} fontSize={item.size} fontWeight={item.weight} fill={item.fill}
          textAnchor={item.anchor === 'middle' ? 'middle' : 'start'} opacity={item.opacity ?? undefined}>
          {item.text}
        </text>
      );
    default:
      return null;
  }
}

function UnitSymbol({ spec, size = 'md', title = '', className = '' }) {
  const options = SIZE_OPTIONS[size] ?? SIZE_OPTIONS.md;
  const symbol = useMemo(
    () => buildUnitSymbol(spec, { showNumber: options.showNumber, showFill: options.showFill }),
    [spec, options]
  );
  const { box } = symbol;
  return (
    <svg
      className={`unit-symbol unit-symbol-${size} ${className}`.trim()}
      viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`}
      width={options.width}
      height={(options.width * box.height) / box.width}
      role="img"
      aria-label={title || undefined}
    >
      {title ? <title>{title}</title> : null}
      {symbol.items.map(renderItem)}
    </svg>
  );
}

export default UnitSymbol;
