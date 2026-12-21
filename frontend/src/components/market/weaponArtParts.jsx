// Zajednički detaljni dijelovi silueta naoružanja (REQ-SW-1340, #829).
function GroundShadow({ cx = 60, cy = 54, rx = 46, ry = 3.2 }) {
  return <ellipse cx={cx} cy={cy} rx={rx} ry={ry} className="wa-shadow" />;
}

function Wheels({ xs, y, r }) {
  return (
    <g className="wa-wheels">
      {xs.map((x) => (
        <g key={x}>
          <circle cx={x} cy={y} r={r} className="wa-dark" />
          <circle cx={x} cy={y} r={r * 0.62} className="wa-shade" />
          <circle cx={x} cy={y} r={r * 0.36} className="wa-hub" />
          <circle cx={x} cy={y} r={r * 0.14} className="wa-dark" />
        </g>
      ))}
    </g>
  );
}

function Tracks({ x, y, width, height = 14, count = 6, skirt = true }) {
  const r = height * 0.34;
  const inner = width - height - 4;
  const step = count > 1 ? inner / (count - 1) : 0;
  const start = x + height / 2 + 2;
  return (
    <g>
      <rect x={x} y={y} width={width} height={height} rx={height / 2} className="wa-dark" />
      <rect x={x + 2} y={y + 2} width={width - 4} height={height - 4} rx={(height - 4) / 2} className="wa-shade" />
      <g className="wa-wheels">
        {Array.from({ length: count }, (_, index) => {
          const cx = start + index * step;
          const isEnd = index === 0 || index === count - 1;
          const cy = isEnd ? y + height * 0.42 : y + height * 0.56;
          return (
            <g key={cx}>
              <circle cx={cx} cy={cy} r={isEnd ? r * 0.92 : r} className="wa-dark" />
              <circle cx={cx} cy={cy} r={r * 0.46} className="wa-hub" />
            </g>
          );
        })}
      </g>
      {skirt ? (
        <path d={`M${x + 1} ${y + 1} H${x + width - 1} V${y + 5.5} H${x + 3} Z`} className="wa-body" />
      ) : null}
    </g>
  );
}

function Antenna({ x, y, h = 13, tilt = -3 }) {
  return <line x1={x} y1={y} x2={x + tilt} y2={y - h} className="wa-line" strokeWidth="0.9" />;
}

export { Antenna, GroundShadow, Tracks, Wheels };
