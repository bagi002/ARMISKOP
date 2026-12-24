import { Antenna, Barrel, GroundShadow, Skirt, Tracks } from './weaponArtParts';

// Tenkovi: savremeni sa kosom kupolom, niski sa oblom kupolom i klasični srednji (REQ-SW-1332, REQ-SW-1464).
function ModernTank() {
  return (
    <g className="wa-body">
      <GroundShadow cx={57} />
      <Antenna x={27} y={21} h={15} />
      <g className="wa-gun"><Barrel x={78} y={24.6} length={40} h={3.2} sleeve={0.38} brake={3} /></g>
      <Tracks x={9} width={92} count={6} />
      <path d="M9 41 L12 33.4 H84 L105 38.2 L100.4 42 H10 Z" className="wa-hull" />
      <path d="M12 33.4 H84 L93 35.4 H11.2 Z" className="wa-light" />
      <Skirt x={9} width={88} panels={6} />
      <path d="M16 23 H28 V31 H18 Z" className="wa-shade" />
      <path d="M19 25.4 H27 M19.4 28.2 H27" className="wa-line wa-detail" />
      <path d="M26 33.4 L24.6 24.6 L30 19.6 H62 L84.6 26.8 L79 33.4 Z" className="wa-hull" />
      <path d="M30 19.6 H62 L75 23.8 H26 Z" className="wa-light" />
      <path d="M62 24 L67.4 33.2 M46 24 V33" className="wa-line wa-detail" />
      <path d="M31 27.4 H35 V31 H31 Z M36.4 27.4 H40.4 V31 H36.4 Z" className="wa-dark wa-detail" />
      <path d="M50 19.6 V16.4 Q50 15 51.4 15 H57 Q58.4 15 58.4 16.4 V19.6 Z" className="wa-shade" />
      <rect x={55.2} y={16} width={3.4} height={2.2} rx={0.4} className="wa-glass" />
      <path d="M34 19.6 H44 L42.6 17.4 H36 Z" className="wa-dark" />
      <path d="M40 16.4 H52" className="wa-strut" />
      <rect x={99} y={37.8} width={3} height={1.8} rx={0.5} className="wa-lamp wa-detail" />
    </g>
  );
}

function LowTank() {
  return (
    <g className="wa-body">
      <GroundShadow cx={57} />
      <Antenna x={38} y={25} h={14} tilt={-4} />
      <g className="wa-gun"><Barrel x={77} y={26} length={41} h={3} sleeve={0.42} /></g>
      <Tracks x={9} width={92} count={6} />
      <rect x={5} y={30} width={9.6} height={5.4} rx={2.4} className="wa-shade" />
      <path d="M8 30 V35.4 M11.4 30 V35.4" className="wa-line wa-detail" />
      <path d="M9 41 L12.6 35 H86 L106 39.6 L101 42 H10 Z" className="wa-hull" />
      <path d="M12.6 35 H86 L94 36.8 H11.6 Z" className="wa-light" />
      <path d="M8 40.4 H102 L99 43.4 H11 Z" className="wa-shade" />
      <path d="M31 35 Q32 25.6 46 22.8 Q62 20.2 74 26.4 Q81 30 82.6 35 Z" className="wa-hull" />
      <path d="M37 27.4 Q46 21.8 58 22 Q68 22.4 74.6 26.8 Q58 23.8 37 27.4 Z" className="wa-light" />
      <path d="M61 27.6 L64 31.6 M65 28 L68 32 M69 28.8 L72 32.6 M73 30 L75.8 33.4" className="wa-line" />
      <circle cx={80} cy={24.8} r={2.8} className="wa-dark" />
      <path d="M81.4 22.6 V27" className="wa-glass-edge" />
      <path d="M46 22.8 L47.4 19 H57 L58.4 21.6 Z" className="wa-shade" />
      <path d="M49 17.6 H64" className="wa-strut" />
      <path d="M34 31 H45 V34 H34 Z" className="wa-shade wa-detail" />
    </g>
  );
}

function ClassicTank() {
  return (
    <g className="wa-body">
      <GroundShadow cx={58} rx={45} />
      <Antenna x={30} y={30} h={15} tilt={-2} />
      <g className="wa-gun"><Barrel x={73} y={22.4} length={36} h={2.8} brake={4} /></g>
      <Tracks x={12} width={88} y={40} height={14} count={5} r={5.6} />
      <path d="M12 40.6 L20 30.4 H79 L102 39.6 L98 41.8 H13 Z" className="wa-hull" />
      <path d="M20 30.4 H79 L84.6 32.6 H18.2 Z" className="wa-light" />
      <path d="M10 39.4 H101 L98 42.2 H12.6 Z" className="wa-shade" />
      <path d="M24 34 H44 V37.6 H24 Z" className="wa-wood wa-detail" />
      <circle cx={89} cy={36.4} r={1.6} className="wa-dark" />
      <path d="M40.6 30.4 L43.4 20.4 Q44 18.4 46 18.4 H65 Q69 18.4 71.4 21 L77.4 27.6 L74.6 30.4 Z" className="wa-hull" />
      <path d="M46 18.4 H65 Q68.4 18.4 70.6 20.4 L71.6 21.6 H43.2 Q44 18.4 46 18.4 Z" className="wa-light" />
      <path d="M70 21.6 H76.4 Q78 24.4 76.4 27.4 H70 Z" className="wa-shade" />
      <path d="M47 18.4 V14.4 Q47 13 48.4 13 H57 Q58.4 13 58.4 14.4 V18.4 Z" className="wa-shade" />
      <path d="M49 15.6 H51.4 M53.6 15.6 H56" className="wa-glass-edge" />
      <path d="M47 25.4 H60" className="wa-line wa-detail" />
    </g>
  );
}

const PROFILES = [ModernTank, LowTank, ClassicTank];

function TankArt({ variant = 0 }) {
  const Profile = PROFILES[variant];
  return <Profile />;
}

export default TankArt;
