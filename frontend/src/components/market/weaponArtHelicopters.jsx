import { GroundShadow, Missile, Wheels } from './weaponArtParts';

function Rotor({ x, y, span }) {
  return (
    <g>
      <rect x={x - 1.8} y={y} width={3.6} height={7} className="wa-dark" />
      <g className="wa-rotor">
        <path d={`M${x - span} ${y + 1.4} L${x} ${y - 0.8} L${x + span} ${y + 1.4} L${x} ${y + 1.8} Z`} className="wa-dark" />
      </g>
      <rect x={x - 3.6} y={y - 1.4} width={7.2} height={2.8} rx={1.2} className="wa-shade" />
    </g>
  );
}

// Helikopteri: transportni, teški sa dva rotora i jurišni (REQ-SW-1332, REQ-SW-1464).
function TransportHelicopter() {
  return (
    <g className="wa-body">
      <GroundShadow cx={66} rx={36} />
      <Rotor x={67} y={11} span={48} />
      <path d="M12 25.4 L6 12.6 H12.4 L22 25.6 Z" className="wa-shade" />
      <path d="M101 37 Q100 27 88 24 Q82 22.6 74 22.6 H52 Q46 22.6 41 25.4 L12 25.4 Q8.4 25.6 9 28 Q9.4 29.8 12 30.4 L42 35.4 Q46 43.6 54 43.6 H90 Q101 43.6 101 37 Z" className="wa-hull" />
      <path d="M88 24 Q82 22.6 74 22.6 H52 Q46 22.6 41 25.4 L12 25.4 L13 27 H92 Q90.4 24.8 88 24 Z" className="wa-light" />
      <path d="M48 37.6 H101 Q100.4 43.6 90 43.6 H54 Q50 43.4 48 37.6 Z" className="wa-shade" />
      <path d="M50 22.6 Q52 17.4 57 17.2 H76 Q82 17.4 85 23 Z" className="wa-shade" />
      <path d="M78 19.4 Q81 20 82.4 22.6 H78 Z" className="wa-dark" />
      <path d="M88.6 26 Q97.6 28.4 99 35 H88.6 Z" className="wa-glass" />
      <path d="M80 26.4 H86.4 V34.6 H80 Z" className="wa-glass" />
      <circle cx={52} cy={31} r={2.5} className="wa-glass" />
      <circle cx={60} cy={31} r={2.5} className="wa-glass" />
      <path d="M66 26 H76.4 V41 H66 Z" className="wa-line" />
      <circle cx={71.2} cy={31} r={2.5} className="wa-glass" />
      <path d="M56 42 V47 M91 42 V48" className="wa-strut" />
      <Wheels xs={[56]} y={48.8} r={4.4} />
      <Wheels xs={[91]} y={50} r={3.2} />
      <circle cx={8.4} cy={15} r={7.4} className="wa-tail-rotor" />
    </g>
  );
}

function TandemHelicopter() {
  return (
    <g className="wa-body">
      <GroundShadow cx={60} rx={44} />
      <Rotor x={25} y={8} span={24} />
      <Rotor x={92} y={14} span={24} />
      <path d="M11 30 L15 14.6 Q15.6 13 17.4 13 H30 Q31.8 13 32.6 14.6 L41 27 Z" className="wa-shade" />
      <path d="M80 27 L84.6 20.4 Q85.4 19 87 19 H96 Q97.6 19 98.4 20.4 L103 28 Z" className="wa-shade" />
      <path d="M10 31 Q10 25.6 16 25.6 H94 Q107 25.8 111 35.4 Q112.6 43.6 102 43.6 H26 Q21 43.6 17.6 40 Z" className="wa-hull" />
      <path d="M10.6 28.4 Q12 25.6 16 25.6 H94 Q101 25.8 105.6 28.4 Z" className="wa-light" />
      <path d="M17 39.4 H111.4 Q110.6 43.6 102 43.6 H26 Q21 43.6 17 39.4 Z" className="wa-shade" />
      <path d="M97 28.6 Q105.6 29.4 108.8 36 H97 Z" className="wa-glass" />
      {[34, 44, 54, 64, 74].map((x) => <circle key={x} cx={x} cy={33} r={2.5} className="wa-glass" />)}
      <path d="M82 29 H91 V42 H82 Z M12 33 H28" className="wa-line wa-detail" />
      <path d="M30 42 V48 M88 42 V48" className="wa-strut" />
      <Wheels xs={[30, 88]} y={49.4} r={4} />
    </g>
  );
}

function AttackHelicopter() {
  return (
    <g className="wa-body">
      <GroundShadow cx={66} rx={36} />
      <Rotor x={62} y={9.4} span={46} />
      <path d="M12 26 L4 10.6 H11 L22 26 Z" className="wa-shade" />
      <path d="M111 36.4 Q110 32.2 102 31.4 L90 29.6 L77 23 L70 19.6 H52 L42 25 L13 25.6 Q8 26 9 28.6 Q9.6 30 13 30.6 L43 34.6 L52 41.6 H92 Q110 41.6 111 36.4 Z" className="wa-hull" />
      <path d="M77 23 L70 19.6 H52 L42 25 L13 25.6 L13.6 27 H72 Z" className="wa-light" />
      <path d="M46 37 H111 Q109 41.6 92 41.6 H52 Z" className="wa-shade" />
      <path d="M51 20.4 Q53 15.4 58 15.2 H69 Q73 15.6 74.6 21.8 Z" className="wa-shade" />
      <path d="M101 31 L94.6 26 H87.6 L90 30 Z" className="wa-glass" />
      <path d="M88.6 29.4 L82 21.4 H74.6 L78 27.6 Z" className="wa-glass" />
      <path d="M44 31.4 H74 M78 29 V37" className="wa-line wa-detail" />
      <circle cx={109} cy={35.6} r={2.6} className="wa-dark" />
      <g className="wa-gun">
        <circle cx={94} cy={43} r={2.8} className="wa-dark" />
        <path d="M95 43.6 L111 45.2" className="wa-strut" />
      </g>
      <path d="M52 32 H72 L69 35.4 H54 Z" className="wa-dark" />
      <rect x={50} y={35.6} width={17} height={5.6} rx={2.6} className="wa-dark" />
      <path d="M66.4 36.6 V40.2" className="wa-glass-edge" />
      <Missile x={54} y={42.6} length={19} h={2.4} fins={false} />
      <path d="M82 41 L86 48 M20 30 L18 37" className="wa-strut" />
      <Wheels xs={[86]} y={49.8} r={4} />
      <Wheels xs={[18]} y={38.6} r={2.2} />
      <circle cx={7} cy={13.4} r={7} className="wa-tail-rotor" />
    </g>
  );
}

const PROFILES = [TransportHelicopter, TandemHelicopter, AttackHelicopter];

function HelicopterArt({ variant = 0 }) {
  const Profile = PROFILES[variant];
  return <Profile />;
}

export default HelicopterArt;
