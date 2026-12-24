import { Antenna, Barrel, GroundShadow, Tracks, Truck, Wheels } from './weaponArtParts';

// Artiljerija: samohodna haubica, vučena haubica i višecijevni bacač raketa (REQ-SW-1332, REQ-SW-1464).
function SelfPropelled() {
  return (
    <g className="wa-body">
      <GroundShadow cx={56} />
      <Antenna x={20} y={18} h={13} />
      <g className="wa-gun">
        <g transform="rotate(-17 66 27)"><Barrel x={62} y={25} length={54} h={3.8} sleeve={0.36} brake={7} /></g>
        <circle cx={117} cy={9.6} r={5} className="wa-flash" />
      </g>
      <Tracks x={8} width={92} count={6} />
      <path d="M8 41 L11 33.6 H86 L104 39 L99 42 H9 Z" className="wa-hull" />
      <path d="M11 33.6 H86 L92 35.4 H10.2 Z" className="wa-light" />
      <path d="M8 40.2 H101 L98 43 H10 Z" className="wa-shade" />
      <path d="M12 33.6 V19 Q12 17 14 17 H57 L71 24.6 L73.6 33.6 Z" className="wa-hull" />
      <path d="M12 19 Q12 17 14 17 H57 L62.6 20 H12 Z" className="wa-light" />
      <path d="M62 24 L69 25.4 L70.6 31 L63 32 Z" className="wa-dark" />
      <path d="M17 22.6 H28 V31.6 H17 Z M44 20.6 V33" className="wa-line" />
      <path d="M33 23 H40 V28 H33 Z" className="wa-shade wa-detail" />
      <path d="M30 17 V14.2 Q30 13 31.4 13 H39 Q40.4 13 40.4 14.2 V17 Z" className="wa-shade" />
      <path d="M36 11.4 H50" className="wa-strut" />
      <path d="M6 36 H9 V46 L5 48 Z" className="wa-dark" />
    </g>
  );
}

function TowedHowitzer() {
  return (
    <g className="wa-body">
      <GroundShadow cx={56} rx={48} />
      <path d="M60 40 L64 44.6 L16 53 L9 54.4 L10 50.4 Z" className="wa-hull" />
      <path d="M6 47 L12 49 L10.6 55 H4.6 Z" className="wa-dark" />
      <path d="M60 41 L18 49.6" className="wa-shine wa-detail" />
      <g className="wa-gun">
        <g transform="rotate(-24 58 32)">
          <rect x={34} y={28} width={13} height={8} rx={1.2} className="wa-shade" />
          <Barrel x={44} y={29.6} length={66} h={4} brake={8} />
          <rect x={46} y={25.6} width={32} height={3.4} rx={1.4} className="wa-hull" />
          <rect x={46} y={34.2} width={26} height={2.8} rx={1.2} className="wa-shade" />
        </g>
        <circle cx={107} cy={10.6} r={5} className="wa-flash" />
      </g>
      <path d="M50 34 L66 30 L68 40 L58 44 Z" className="wa-shade" />
      <path d="M62.6 16.4 L69 19 L74.4 43 L67.4 45 Z" className="wa-hull" />
      <path d="M62.6 16.4 L69 19 L69.8 22.6 L63.4 20 Z" className="wa-light" />
      <path d="M66 25 L68 34" className="wa-line wa-detail" />
      <Wheels xs={[59]} y={44} r={10} />
    </g>
  );
}

function RocketLauncher() {
  return (
    <g className="wa-body">
      <GroundShadow rx={52} />
      <Truck />
      <path d="M26 39 L34 29 H50 L56 39 Z" className="wa-shade" />
      <g className="wa-gun">
        <g transform="rotate(-20 40 28)">
          <rect x={10} y={14} width={62} height={17} rx={1.4} className="wa-hull" />
          <rect x={10} y={14} width={62} height={3.6} rx={1.2} className="wa-light" />
          <path d="M10 18.4 H72 M10 22.6 H72 M10 26.8 H72" className="wa-line" />
          <path d="M22 13.4 V31.6 M58 13.4 V31.6" className="wa-strut" />
          <rect x={69.6} y={13.4} width={3.6} height={18.2} rx={0.8} className="wa-dark" />
          {[16.2, 20.5, 24.7, 28.9].map((y) => <circle key={y} cx={73.4} cy={y} r={1.6} className="wa-accent" />)}
        </g>
        <circle cx={77} cy={10} r={5} className="wa-flash" />
      </g>
      <path d="M12 42 V52 M8.6 52.6 H15.4" className="wa-strut" />
    </g>
  );
}

const PROFILES = [SelfPropelled, TowedHowitzer, RocketLauncher];

function ArtilleryArt({ variant = 0 }) {
  const Profile = PROFILES[variant];
  return <Profile />;
}

export default ArtilleryArt;
