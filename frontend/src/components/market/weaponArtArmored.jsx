import { Antenna, Barrel, GroundShadow, Missile, Skirt, Tracks, Wheels } from './weaponArtParts';

// Oklopna vozila: točkaš 8x8, gusjenični BVP i lako izviđačko 4x4 (REQ-SW-1332, REQ-SW-1464).
function EightWheeler() {
  return (
    <g className="wa-body">
      <GroundShadow cx={58} rx={50} />
      <Antenna x={20} y={27} h={14} />
      <g className="wa-gun"><Barrel x={68} y={20.8} length={30} h={2.2} brake={3} /></g>
      <path d="M7 36 L11.6 26.6 H82 L110 35.4 L106 43.6 L98 46.4 H16 L8.6 43 Z" className="wa-hull" />
      <path d="M11.6 26.6 H82 L93 30 H10 Z" className="wa-light" />
      <path d="M7.4 37.6 H109 L106 43.6 L98 46.4 H16 L8.6 43 Z" className="wa-shade" />
      <path d="M81 29 L90 31.8 V34 H81 Z" className="wa-glass" />
      <path d="M22 31.4 H27 V34.4 H22 Z M33 31.4 H38 V34.4 H33 Z M44 31.4 H49 V34.4 H44 Z" className="wa-dark" />
      <path d="M56 27.6 V37 H67 V27.6" className="wa-line wa-detail" />
      <path d="M44 26.6 L47.6 19.4 Q48.2 18 49.8 18 H66 Q67.4 18 68.2 19.2 L73 26.6 Z" className="wa-hull" />
      <path d="M47.6 19.4 Q48.2 18 49.8 18 H66 Q67.4 18 68.2 19.2 L69 20.6 H47 Z" className="wa-light" />
      <rect x={52} y={15.4} width={6.6} height={2.8} rx={0.7} className="wa-shade" />
      <rect x={105} y={36.4} width={3} height={2} rx={0.5} className="wa-lamp wa-detail" />
      {[21, 43, 71, 93].map((x) => <circle key={x} cx={x} cy={46} r={8.2} className="wa-arch" />)}
      <Wheels xs={[21, 43, 71, 93]} y={47.2} r={6.7} />
    </g>
  );
}

function TrackedCarrier() {
  return (
    <g className="wa-body">
      <GroundShadow cx={57} />
      <Antenna x={22} y={30} h={14} />
      <g className="wa-gun">
        <Barrel x={72} y={24} length={28} h={2.2} brake={3} />
        <Missile x={50} y={15.4} length={21} h={2.8} fins={false} />
      </g>
      <Tracks x={9} width={92} count={6} r={4} />
      <path d="M8 40.6 L10.6 29.6 H72 L110 38.6 L104 42 H9 Z" className="wa-hull" />
      <path d="M10.6 29.6 H72 L82 32 H10 Z" className="wa-light" />
      <path d="M74 32.6 L98 38 H70 Z" className="wa-shade wa-detail" />
      <Skirt x={8} width={92} y={39.4} height={5} panels={4} />
      <path d="M16 33 H20.4 V36 H16 Z M25 33 H29.4 V36 H25 Z M34 33 H38.4 V36 H34 Z" className="wa-dark" />
      <path d="M47 29.6 L51.6 21.6 Q52.2 20.4 53.6 20.4 H67 Q68.4 20.4 69.2 21.6 L76 29.6 Z" className="wa-hull" />
      <path d="M51.6 21.6 Q52.2 20.4 53.6 20.4 H67 Q68.4 20.4 69.2 21.6 L70.6 23.2 H50.6 Z" className="wa-light" />
      <rect x={58} y={18} width={5} height={2.6} className="wa-dark" />
      <path d="M60 25.4 H67" className="wa-line wa-detail" />
    </g>
  );
}

function ScoutCar() {
  return (
    <g className="wa-body">
      <GroundShadow cx={58} rx={47} />
      <Antenna x={20} y={24} h={13} />
      <g className="wa-gun">
        <Barrel x={56} y={12.6} length={26} h={1.8} />
        <path d="M46 19.6 V13 Q46 11 48 11 H55 Q57 11 57 13 V19.6 Z" className="wa-shade" />
        <path d="M55.4 11 L59.4 10 V17 L55.4 17.4 Z" className="wa-dark" />
      </g>
      <path d="M11 43 V27 Q11 25.6 12 24.6 L16.4 20.4 Q17.4 19.4 19 19.4 H66 Q67.6 19.4 68.6 20.6 L77.4 30 L102 33.4 Q106 34 106 38 V43 L102 46 H14 Z" className="wa-hull" />
      <path d="M16.4 20.4 Q17.4 19.4 19 19.4 H66 Q67.6 19.4 68.6 20.6 L70.4 22.4 H14.2 Z" className="wa-light" />
      <path d="M11 38.6 H106 V43 L102 46 H14 Z" className="wa-shade" />
      <path d="M64.4 22.8 H68 L74.4 29.8 H64.4 Z" className="wa-glass" />
      <path d="M48.6 23.4 H60 V29.8 H48.6 Z M34 23.4 H44.6 V29.8 H34 Z M17 23.4 H29 V29.8 H17 Z" className="wa-glass" />
      <path d="M46.6 22 V41 M62 22 V41 M31.6 22 V41 M80 33 H100" className="wa-line wa-detail" />
      <path d="M50 33 H53 M35.6 33 H38.6" className="wa-line wa-detail" />
      <rect x={102.6} y={35.6} width={3.6} height={2.6} rx={0.6} className="wa-lamp" />
      <rect x={6} y={27} width={4.6} height={11} rx={2} className="wa-tire" />
      {[29, 88].map((x) => <circle key={x} cx={x} cy={45} r={9.6} className="wa-arch" />)}
      <Wheels xs={[29, 88]} y={46} r={8} />
    </g>
  );
}

const PROFILES = [EightWheeler, TrackedCarrier, ScoutCar];

function ArmoredArt({ variant = 0 }) {
  const Profile = PROFILES[variant];
  return <Profile />;
}

export default ArmoredArt;
