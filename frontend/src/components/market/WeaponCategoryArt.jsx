// Silueta za svaku kategoriju naoruzanja; animirani delovi imaju wa-* klase (REQ-SW-256).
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

function SmallArmsArt() {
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

function TankArt() {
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

function ArmoredArt() {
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

function ArtilleryArt() {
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

function PvoArt() {
  return (
    <g className="wa-body">
      <rect x={12} y={32} width={72} height={11} rx={2} />
      <path d="M84 43 V28 H98 L107 37 V43 Z" />
      <g transform="rotate(-28 46 30)">
        <rect x={30} y={18} width={40} height={5} rx={2.5} />
        <rect x={30} y={25} width={40} height={5} rx={2.5} />
      </g>
      <rect x={18} y={16} width={3} height={16} />
      <g className="wa-radar"><path d="M10 10 Q19 18 28 10 L26 8 Q19 13 12 8 Z" /></g>
      <Wheels xs={[26, 46, 66, 94]} y={46} r={6} />
    </g>
  );
}

function HelicopterArt() {
  return (
    <g className="wa-body">
      <rect x={14} y={14} width={86} height={3} rx={1.5} className="wa-rotor" />
      <rect x={54} y={16} width={4} height={8} />
      <ellipse cx={54} cy={34} rx={26} ry={11} />
      <path d="M76 31 L112 27 L112 32 L78 40 Z" />
      <circle cx={111} cy={26} r={6} className="wa-tail-rotor" />
      <path d="M36 32 Q40 25 50 25 L50 33 Z" className="wa-hub" />
      <rect x={34} y={51} width={42} height={2.5} rx={1.2} />
      <rect x={42} y={44} width={2.5} height={8} />
      <rect x={66} y={44} width={2.5} height={8} />
    </g>
  );
}

function AircraftArt() {
  return (
    <g className="wa-body">
      <path d="M2 35 L14 31 L14 39 Z" className="wa-flame" />
      <path d="M14 33 L26 29 H84 Q104 29 116 34 Q104 39 84 39 H26 L14 37 Z" />
      <path d="M76 29 Q86 21 96 29 Z" className="wa-hub" />
      <path d="M20 29 L12 10 H22 L38 29 Z" />
      <path d="M44 37 H70 L54 53 H42 Z" />
      <path d="M18 36 H30 L24 44 H18 Z" />
    </g>
  );
}

const ART = {
  small_arms: SmallArmsArt,
  tanks: TankArt,
  armored_vehicles: ArmoredArt,
  artillery: ArtilleryArt,
  pvo: PvoArt,
  helicopters: HelicopterArt,
  aircraft: AircraftArt
};

function WeaponCategoryArt({ category, className = '' }) {
  const Art = ART[category] ?? TankArt;
  return (
    <svg className={`weapon-art ${className}`} viewBox="0 0 120 60" aria-hidden="true">
      <Art />
    </svg>
  );
}

export default WeaponCategoryArt;
