import { Missile } from './weaponArtParts';

// Avioni: višenamjenski lovac, delta presretač i jurišnik (REQ-SW-1332, REQ-SW-1464). U letu su, pa nemaju sjenku na tlu.
function MultiroleFighter() {
  return (
    <g className="wa-body">
      <path d="M0 33.4 L10 29.6 V37.4 Z" className="wa-flame" />
      <path d="M36 28.6 L20 7 H11.4 L16.6 29 Z" className="wa-hull" />
      <path d="M20 7 H11.4 L12.4 11 H23 Z" className="wa-light" />
      <path d="M24 17 L30 27" className="wa-line wa-detail" />
      <path d="M8 29.4 H16 V37.8 H8 Z" className="wa-dark" />
      <path d="M15 28.8 L30 27.6 H50 L60 24.4 Q74 19.6 86 25.6 L98 29.4 Q110 31.4 118.6 34.6 Q108 36.6 96 37.2 H80 L74 42.8 H50 L36 39.6 L15 38 Z" className="wa-hull" />
      <path d="M30 27.6 H50 L60 24.4 Q74 19.6 86 25.6 L98 29.4 Q104 30.4 109 31.6 H24 Z" className="wa-light" />
      <path d="M50 42.8 L46 38.4 H78 L74 42.8 Z" className="wa-shade" />
      <path d="M76 38.2 H80 L75 42.6 H72 Z" className="wa-dark" />
      <path d="M62 25 Q70 16.6 80 19.4 Q87 21.6 90 27 Q76 28 62 25 Z" className="wa-glass" />
      <path d="M77 18.8 L79 27.4" className="wa-line wa-detail" />
      <path d="M44 29.4 V37.6 M94 30 L93 36.8" className="wa-line wa-detail" />
      <path d="M74 33 L38 52 H26 L38 33 Z" className="wa-shade" />
      <path d="M74 33 L70 35 H37 L38 33 Z" className="wa-mid" />
      <path d="M30 34 L15 44 H7.6 L16 34 Z" className="wa-shade" />
      <Missile x={26} y={51} length={26} h={2.4} />
    </g>
  );
}

function DeltaInterceptor() {
  return (
    <g className="wa-body">
      <path d="M0 34.4 L9 30 V38.8 Z" className="wa-flame" />
      <path d="M42 28.4 L18 6 H9.6 L12 30 Z" className="wa-hull" />
      <path d="M18 6 H9.6 L10 10 H22.2 Z" className="wa-light" />
      <path d="M7 29.6 H14 V39.2 H7 Z" className="wa-dark" />
      <path d="M13 28.8 H40 Q54 25.4 68 26.8 L102 29.6 Q105 30 105 32 V36.4 Q105 38.4 102 38.8 L60 41 H26 L13 40 Z" className="wa-hull" />
      <path d="M13 28.8 H40 Q54 25.4 68 26.8 L102 29.6 Q104.6 29.9 105 31.6 L14 31.8 Z" className="wa-light" />
      <path d="M102 31 L114 34.2 L102 37.4 Z" className="wa-accent" />
      <path d="M114 34.2 H120" className="wa-strut" />
      <path d="M101 29.6 Q105 29.8 105 32 V36.4 Q105 38.6 101 38.8 Z" className="wa-dark" />
      <path d="M68 27 Q73 20.4 81 21.6 Q88 23 91.6 28.8 Q80 29.4 68 27 Z" className="wa-glass" />
      <path d="M80 21.4 L82 28.6 M94 29.6 V38.4 M52 27.4 V39" className="wa-line wa-detail" />
      <path d="M80 34 L36 54 H24 V34 Z" className="wa-shade" />
      <path d="M80 34 L75.6 36 H24 V34 Z" className="wa-mid" />
      <path d="M44 42 V48" className="wa-line wa-detail" />
      <path d="M52 43 H74 Q80 43.4 82 45.4 Q80 47.6 74 47.8 H52 Q47 47.4 46 45.4 Q47 43.4 52 43 Z" className="wa-dark" />
    </g>
  );
}

function AttackPlane() {
  return (
    <g className="wa-body">
      <path d="M28 30 L17 8.6 H7 L11 30.6 Z" className="wa-hull" />
      <path d="M17 8.6 H7 L7.8 12.6 H19 Z" className="wa-light" />
      <path d="M11 20 H22" className="wa-line wa-detail" />
      <path d="M6 31 L30 28.6 H74 Q78 22.6 88 23 Q96 23.6 100 28.8 L110 31.4 Q116.6 33.6 113 37 Q108 41.4 94 41.8 H48 L8 35 Q4 33 6 31 Z" className="wa-hull" />
      <path d="M6 31 L30 28.6 H100 L107 30.6 L108 32 H5.4 Z" className="wa-light" />
      <path d="M46 38.6 H112 Q107 41.6 94 41.8 H48 Z" className="wa-shade" />
      <path d="M74 28.8 Q78 21.4 87 21.6 Q96 22.4 99.4 28.8 Z" className="wa-glass" />
      <path d="M86 21.6 V28.8 M103 31 V39.4 M70 29.4 V40" className="wa-line wa-detail" />
      <path d="M28 21 Q28 18.8 31 18.8 H56 Q60 19 60 24 Q60 29.4 56 29.6 H34 Q28 29 26 25 Z" className="wa-shade" />
      <path d="M31 18.8 H56 Q58.6 19 59.4 21 H28 Q28.4 18.8 31 18.8 Z" className="wa-mid" />
      <path d="M57 19.2 Q61 20.4 61 24.2 Q61 28.6 57 29.4 Z" className="wa-dark" />
      <path d="M26 21.6 H22.6 V27 H27 Z" className="wa-dark" />
      <path d="M76 34.4 L66 48 H46 L44 34.4 Z" className="wa-shade" />
      <path d="M76 34.4 L74.4 36.6 H44.4 L44 34.4 Z" className="wa-mid" />
      <Missile x={42} y={48.6} length={22} h={3.6} />
      <Missile x={50} y={43} length={22} h={3.2} />
      <path d="M112 36.2 H119" className="wa-strut" />
      <path d="M24 32.6 L12 40.6 H5 L10 32.6 Z" className="wa-shade" />
    </g>
  );
}

const PROFILES = [MultiroleFighter, DeltaInterceptor, AttackPlane];

function AircraftArt({ variant = 0 }) {
  const Profile = PROFILES[variant];
  return <Profile />;
}

export default AircraftArt;
