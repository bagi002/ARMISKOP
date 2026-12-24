// Zajednički dijelovi silueta naoružanja (REQ-SW-1340, REQ-SW-1464). Sve gleda udesno i stoji na y = 54.
// `wa-hull` nosi preliv od svijetlog vrha ka tamnom dnu, a `wa-detail` su sitnice koje male ikonice ne crtaju.
function GroundShadow({ cx = 60, cy = 55, rx = 48, ry = 2.6 }) {
  return <ellipse cx={cx} cy={cy} rx={rx} ry={ry} className="wa-shadow" />;
}

function Wheel({ x, y, r }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r} className="wa-tire" />
      <circle cx={x} cy={y} r={r * 0.6} className="wa-shade" />
      <circle cx={x} cy={y} r={r * 0.42} className="wa-hub" />
      <circle cx={x} cy={y} r={r * 0.16} className="wa-tire" />
    </g>
  );
}

function Wheels({ xs, y = 47.5, r = 6 }) {
  return <g className="wa-wheels">{xs.map((x) => <Wheel key={x} x={x} y={y} r={r} />)}</g>;
}

// Gusjenica: trapez sa podignutim pogonskim i zateznim točkom, člancima po ivici i potpornim točkovima.
function Tracks({ x, width, y = 41, height = 13, count = 6, r = 4.1 }) {
  const end = x + width;
  const bottom = y + height;
  const first = x + 14;
  const step = (width - 28) / (count - 1);
  const belt = `M${x + 5} ${y} H${end - 5} Q${end + 1} ${y} ${end} ${y + 5} L${end - 9} ${bottom - 1} Q${end - 10} ${bottom} ${end - 13} ${bottom} H${x + 13} Q${x + 10} ${bottom} ${x + 9} ${bottom - 1} L${x} ${y + 5} Q${x - 1} ${y} ${x + 5} ${y} Z`;
  return (
    <g>
      <path d={belt} className="wa-tire" />
      <path d={belt} className="wa-links wa-detail" />
      <g className="wa-wheels">
        <Wheel x={x + 5.6} y={y + 5} r={3.5} />
        <Wheel x={end - 5.6} y={y + 5} r={3.5} />
        {Array.from({ length: count }, (_, index) => <Wheel key={index} x={first + index * step} y={bottom - r - 1.3} r={r} />)}
      </g>
    </g>
  );
}

// Bočni zastori preko gornjeg dijela gusjenice, sa spojevima ploča.
function Skirt({ x, width, y = 40, height = 5.5, panels = 5 }) {
  const step = width / panels;
  return (
    <g>
      <path d={`M${x} ${y} H${x + width} L${x + width - 3} ${y + height} H${x + 3} Z`} className="wa-hull" />
      {Array.from({ length: panels - 1 }, (_, index) => (
        <path key={index} d={`M${x + (index + 1) * step} ${y + 0.6} V${y + height - 0.4}`} className="wa-line wa-detail" />
      ))}
    </g>
  );
}

function Antenna({ x, y, h = 13, tilt = -3 }) {
  return <path d={`M${x} ${y} L${x + tilt} ${y - h}`} className="wa-line wa-detail" />;
}

// Vodoravna cijev sa sjajem po gornjoj ivici; `sleeve` je zadebljanje, `brake` kočnica na ustima.
function Barrel({ x, y, length, h = 3, sleeve = null, brake = 0 }) {
  return (
    <g>
      <rect x={x} y={y} width={length} height={h} rx={h * 0.3} className="wa-dark" />
      <rect x={x} y={y + h * 0.12} width={length} height={h * 0.28} className="wa-mid" />
      {sleeve === null ? null : <rect x={x + length * sleeve} y={y - 0.8} width={9} height={h + 1.6} rx={1.2} className="wa-shade" />}
      {brake ? <rect x={x + length - brake} y={y - 0.8} width={brake} height={h + 1.6} rx={0.7} className="wa-shade" /> : null}
    </g>
  );
}

// Raketa ili projektil: tijelo, bojeva glava i krilca.
function Missile({ x, y, length, h = 4, fins = true }) {
  const nose = length * 0.2;
  const body = x + length - nose;
  const middle = y + h / 2;
  return (
    <g>
      {fins ? <path d={`M${x} ${y - 2.4} L${x + 6} ${y} V${y + h} L${x} ${y + h + 2.4} Z`} className="wa-shade" /> : null}
      <rect x={x} y={y} width={length - nose} height={h} className="wa-hull" />
      <path d={`M${body} ${y} Q${body + nose * 0.6} ${y + h * 0.1} ${x + length} ${middle} Q${body + nose * 0.6} ${y + h * 0.9} ${body} ${y + h} Z`} className="wa-accent" />
      <path d={`M${body - 5} ${y} V${y + h}`} className="wa-line wa-detail" />
    </g>
  );
}

// Teretna šasija sa kabinom naprijed; nadogradnju crta oružje.
function Truck({ xs = [20, 35, 72, 95] }) {
  return (
    <g>
      <rect x={8} y={39} width={102} height={4} rx={0.8} className="wa-dark" />
      <rect x={43} y={42} width={20} height={5.5} rx={1} className="wa-shade" />
      <path d="M81 43 V24.5 Q81 22 83.5 22 H95 Q96.8 22 97.8 23.5 L103 31.5 L110 33.4 Q112 34 112 36 V43 Z" className="wa-hull" />
      <path d="M90 25 H94.8 Q95.8 25 96.4 26 L99.8 31.5 H90 Z" className="wa-glass" />
      <path d="M82.8 25 H87.6 V31.5 H82.8 Z" className="wa-glass" />
      <path d="M88.8 24 V42 M100 34.8 H107" className="wa-line wa-detail" />
      <rect x={109.4} y={35.4} width={2.8} height={2.8} rx={0.6} className="wa-lamp" />
      <rect x={104} y={41} width={9.5} height={3.4} rx={0.8} className="wa-dark" />
      <Wheels xs={xs} />
    </g>
  );
}

export { Antenna, Barrel, GroundShadow, Missile, Skirt, Tracks, Truck, Wheel, Wheels };
