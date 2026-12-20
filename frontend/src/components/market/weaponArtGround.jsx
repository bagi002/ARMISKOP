// Kopnene siluete naoružanja; isti artikl uvijek dobija istu varijantu (REQ-SW-1332).
function Wheels({ xs, y, r }) {
  return (
    <g className="wa-wheels">
      {xs.map((x) => (
        <g key={x}>
          <circle cx={x} cy={y} r={r} className="wa-dark" />
          <circle cx={x} cy={y} r={r * 0.4} className="wa-hub" />
        </g>
      ))}
    </g>
  );
}

function Tracks({ x, y, width }) {
  const step = (width - 20) / 5;
  return (
    <g>
      <rect x={x} y={y} width={width} height={14} rx={7} className="wa-dark" />
      <Wheels xs={Array.from({ length: 6 }, (_, index) => x + 10 + index * step)} y={y + 7} r={4.5} />
    </g>
  );
}

function SmallArmsArt({ variant = 0 }) {
  if (variant === 1) {
    return (
      <g className="wa-body">
        <g className="wa-gun"><rect x={62} y={26} width={50} height={2.6} rx={1} /></g>
        <path d="M10 32 L24 26 H70 V32 H48 L42 38 H28 L18 36 L12 42 H6 Z" />
        <path d="M34 32 H42 L40 46 H32 Z" />
        <rect x={46} y={22} width={14} height={3} rx={1} />
      </g>
    );
  }
  if (variant === 2) {
    return (
      <g className="wa-body">
        <g className="wa-gun"><rect x={74} y={22} width={40} height={4} rx={1.4} /></g>
        <path d="M6 28 L18 22 H78 V30 H50 L44 36 H24 L14 34 Z" />
        <path d="M52 30 H64 L70 50 H56 Z" className="wa-dark" />
        <rect x={36} y={17} width={24} height={5} rx={1} />
      </g>
    );
  }
  return (
    <g className="wa-body">
      <g className="wa-gun"><rect x={70} y={24} width={44} height={3.4} rx={1.2} /></g>
      <path d="M8 30 L22 24 H74 V31 H46 L40 36 H26 L18 34 L10 40 H4 Z" />
      <path d="M48 31 H58 L62 48 H54 Z" className="wa-dark" />
      <path d="M36 31 H44 L42 44 H36 Z" />
      <rect x={40} y={19} width={20} height={4} rx={1} />
    </g>
  );
}

function TankArt({ variant = 0 }) {
  if (variant === 1) {
    return (
      <g className="wa-body">
        <Tracks x={10} y={42} width={96} />
        <path d="M14 43 L22 34 H100 L108 43 Z" />
        <g className="wa-gun"><rect x={70} y={24} width={46} height={3} rx={1.4} /></g>
        <path d="M34 34 L40 22 H78 L84 34 Z" />
      </g>
    );
  }
  if (variant === 2) {
    return (
      <g className="wa-body">
        <Tracks x={22} y={40} width={72} />
        <path d="M26 41 L32 30 H84 L92 41 Z" />
        <g className="wa-gun"><rect x={68} y={20} width={32} height={3.2} rx={1.4} /></g>
        <path d="M42 30 L48 18 H68 L74 30 Z" />
        <rect x={50} y={14} width={8} height={4} rx={1} />
      </g>
    );
  }
  return (
    <g className="wa-body">
      <Tracks x={14} y={40} width={88} />
      <path d="M18 41 L27 30 H95 L104 41 Z" />
      <g className="wa-gun"><rect x={76} y={22} width={38} height={3.4} rx={1.5} /></g>
      <path d="M40 30 L47 19 H73 L80 30 Z" />
      <rect x={52} y={15} width={10} height={4} rx={1} />
    </g>
  );
}

function ArmoredArt({ variant = 0 }) {
  if (variant === 1) {
    return (
      <g className="wa-body">
        <path d="M8 42 L18 24 H96 L112 36 V42 Z" />
        <rect x={40} y={16} width={28} height={8} rx={2} />
        <g className="wa-gun"><rect x={66} y={18} width={34} height={2.4} rx={1} /></g>
        <Wheels xs={[24, 48, 72, 98]} y={46} r={7} />
      </g>
    );
  }
  if (variant === 2) {
    return (
      <g className="wa-body">
        <path d="M16 44 L22 30 H86 L98 38 V44 Z" />
        <rect x={52} y={22} width={16} height={8} rx={2} />
        <g className="wa-gun"><rect x={66} y={24} width={20} height={2.4} rx={1} /></g>
        <Wheels xs={[32, 54, 78]} y={47} r={6.5} />
      </g>
    );
  }
  return (
    <g className="wa-body">
      <path d="M12 44 L20 27 H90 L106 37 V44 Z" />
      <rect x={48} y={19} width={20} height={8} rx={2} />
      <g className="wa-gun"><rect x={66} y={21} width={26} height={2.6} rx={1} /></g>
      <rect x={28} y={31} width={8} height={5} rx={1} className="wa-hub" />
      <rect x={40} y={31} width={8} height={5} rx={1} className="wa-hub" />
      <Wheels xs={[28, 50, 74, 94]} y={47} r={7} />
    </g>
  );
}

function ArtilleryArt({ variant = 0 }) {
  if (variant === 1) {
    return (
      <g className="wa-body">
        <path d="M18 40 H70" />
        <circle cx={28} cy={46} r={8} className="wa-dark" />
        <circle cx={62} cy={46} r={8} className="wa-dark" />
        <path d="M36 40 L48 24 H62 L54 40 Z" />
        <g className="wa-gun">
          <rect x={58} y={16} width={54} height={3.4} rx={1.4} transform="rotate(-32 60 20)" />
          <circle cx={108} cy={2} r={4} className="wa-flash" />
        </g>
      </g>
    );
  }
  if (variant === 2) {
    return (
      <g className="wa-body">
        <Tracks x={14} y={42} width={78} />
        <path d="M18 43 L26 34 H84 L90 43 Z" />
        <rect x={34} y={16} width={8} height={18} rx={1} />
        <rect x={46} y={14} width={8} height={20} rx={1} />
        <rect x={58} y={16} width={8} height={18} rx={1} />
        <g className="wa-gun"><circle cx={92} cy={18} r={4} className="wa-flash" /></g>
      </g>
    );
  }
  return (
    <g className="wa-body">
      <Tracks x={12} y={42} width={80} />
      <path d="M16 43 L24 33 H86 L92 43 Z" />
      <path d="M30 33 V21 H70 L76 33 Z" />
      <g className="wa-gun">
        <rect x={66} y={18} width={46} height={4} rx={1.6} transform="rotate(-24 68 22)" />
        <circle cx={109} cy={3} r={5} className="wa-flash" />
      </g>
    </g>
  );
}

export { ArmoredArt, ArtilleryArt, SmallArmsArt, TankArt, Wheels };
