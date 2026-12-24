import { GroundShadow, Missile, Tracks, Truck } from './weaponArtParts';

// PVO: gusjenični lanser sa radarom, teški lanser sa uspravnim cijevima i osmatrački radar (REQ-SW-1332, REQ-SW-1464).
function MissileCarrier() {
  return (
    <g className="wa-body">
      <GroundShadow cx={57} />
      <Tracks x={9} width={92} count={6} />
      <path d="M8 41 L11 33 H82 L105 38.6 L100 42 H9 Z" className="wa-hull" />
      <path d="M11 33 H82 L91 35.2 H10.2 Z" className="wa-light" />
      <path d="M8 40.2 H102 L99 43 H10 Z" className="wa-shade" />
      <path d="M86 35.4 L95 37.4 H86 Z" className="wa-glass" />
      <path d="M40 33 L44 25 H62 L67 33 Z" className="wa-shade" />
      <g transform="rotate(-24 53 26)">
        <rect x={30} y={24.6} width={44} height={2.4} className="wa-dark" />
        <Missile x={22} y={9.4} length={68} h={4.6} />
        <Missile x={22} y={19} length={68} h={4.6} />
      </g>
      <rect x={18} y={20} width={3} height={13} className="wa-dark" />
      <g className="wa-radar">
        <path d="M7 9 Q19.5 5 32 9 L30.4 19.6 Q19.5 16.4 8.6 19.6 Z" className="wa-hull" />
        <path d="M13 8 L13.8 18 M19.5 7 V17.4 M26 8 L25.2 18 M8 14 Q19.5 10.6 31 14" className="wa-line wa-detail" />
      </g>
    </g>
  );
}

function TubeLauncher() {
  return (
    <g className="wa-body">
      <GroundShadow rx={52} />
      <Truck />
      <path d="M10 39 V33 H40 L44 39 Z" className="wa-shade" />
      <g transform="rotate(-72 20 38)">
        {[[25, 'wa-shade'], [33.4, 'wa-hull'], [41.8, 'wa-hull']].map(([y, tone]) => (
          <g key={y}>
            <rect x={19} y={y} width={37} height={7.6} rx={1.6} className={tone} />
            <path d={`M27 ${y} V${y + 7.6} M46 ${y} V${y + 7.6}`} className="wa-line wa-detail" />
            <rect x={54.4} y={y} width={3} height={7.6} rx={1.2} className="wa-accent" />
          </g>
        ))}
      </g>
      <path d="M46 38.6 V30 Q46 28.4 47.6 28.4 H74 Q75.6 28.4 75.6 30 V38.6 Z" className="wa-hull" />
      <path d="M46 31 V30 Q46 28.4 47.6 28.4 H74 Q75.6 28.4 75.6 30 V31 Z" className="wa-light" />
      <path d="M52 33.4 H58 M52 35.8 H58 M66 31 V38.6" className="wa-line wa-detail" />
      <path d="M11 42 V52 M7.6 52.6 H14.4" className="wa-strut" />
    </g>
  );
}

function RadarStation() {
  return (
    <g className="wa-body">
      <GroundShadow rx={52} />
      <Truck />
      <path d="M9 39 V26.6 Q9 25 10.6 25 H34 Q35.6 25 35.6 26.6 V39 Z" className="wa-hull" />
      <path d="M9 27.6 V26.6 Q9 25 10.6 25 H34 Q35.6 25 35.6 26.6 V27.6 Z" className="wa-light" />
      <path d="M13 30 H20 V34 H13 Z" className="wa-glass" />
      <path d="M25 29.4 H32 V39" className="wa-line wa-detail" />
      <path d="M46 39 L51.4 21 H58.6 L64 39 Z" className="wa-shade" />
      <path d="M49.4 33 H60.6 M50.8 27 L60.6 33 M59.2 27 L49.4 33" className="wa-line wa-detail" />
      <g className="wa-radar">
        <path d="M25 5.6 Q55 -1.6 85 5.6 L82 22.6 Q55 16 28 22.6 Z" className="wa-hull" />
        <path d="M25 5.6 Q55 -1.6 85 5.6 L84.5 8.4 Q55 1.6 25.5 8.4 Z" className="wa-light" />
        <path d="M34 4.4 L36 20.6 M44.6 2.8 L45.6 19.4 M55 2.2 V19 M65.4 2.8 L64.4 19.4 M76 4.4 L74 20.6 M26 11.4 Q55 4.8 84 11.4 M27 17 Q55 10.4 83 17" className="wa-line" />
        <circle cx={55} cy={11.4} r={2.6} className="wa-accent" />
      </g>
    </g>
  );
}

const PROFILES = [MissileCarrier, TubeLauncher, RadarStation];

function PvoArt({ variant = 0 }) {
  const Profile = PROFILES[variant];
  return <Profile />;
}

export default PvoArt;
