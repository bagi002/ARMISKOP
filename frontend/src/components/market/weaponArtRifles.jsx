import { GroundShadow } from './weaponArtParts';

// Puške: jurišna sa drvenim kundakom, moderni karabin i snajper (REQ-SW-1332, REQ-SW-1464).
function AssaultRifle() {
  return (
    <g className="wa-body">
      <GroundShadow cx={58} rx={46} />
      <g className="wa-gun">
        <rect x={86} y={24.6} width={27} height={2.6} className="wa-dark" />
        <rect x={64} y={20.4} width={27} height={3.2} rx={0.8} className="wa-shade" />
        <path d="M88.5 20 H92.5 V28.4 H88.5 Z" className="wa-dark" />
        <path d="M102.6 17.6 H105 L106 25 H101.6 Z" className="wa-dark" />
        <rect x={110.5} y={23.8} width={5.5} height={4.2} rx={0.7} className="wa-shade" />
      </g>
      <path d="M3 28.4 Q3 26.6 5 26.4 L34 23.6 V32 L28 33.2 L8 40.8 Q4 41.8 3.6 38 Z" className="wa-wood" />
      <path d="M6 28.2 L33 25.4" className="wa-shine wa-detail" />
      <path d="M38 32 H46 L42.6 43.4 Q42 44.8 40.4 44.6 L36.4 44 Q34.8 43.6 35.2 42 Z" className="wa-wood" />
      <path d="M51.6 32 H62 Q63 41.4 70.6 47.4 L63 52.6 Q53.4 44 51.6 32 Z" className="wa-dark" />
      <path d="M55 34 Q57 43.4 64.4 49.6 M58.6 33.6 Q60.2 42.4 67 48" className="wa-shine wa-detail" />
      <path d="M33 24.4 Q33 21.4 36.4 21.2 H59 Q62 21.2 64 23.4 V32.6 H33 Z" className="wa-hull" />
      <path d="M45.6 32.8 V37 H52" className="wa-line" />
      <path d="M36.4 22.4 H58.6 Q60.8 22.4 62.4 24 H34.6 Q34.8 22.6 36.4 22.4 Z" className="wa-light" />
      <path d="M36 26 H61 M52 28 H60" className="wa-line wa-detail" />
      <rect x={57} y={19} width={6} height={2.4} rx={0.6} className="wa-dark" />
      <path d="M64 24.2 H86 Q87.4 24.2 87.4 25.6 V29 Q87.4 30.6 85.8 30.6 H66 L64 32 Z" className="wa-wood" />
      <path d="M67 28 H85" className="wa-line wa-detail" />
    </g>
  );
}

function Carbine() {
  return (
    <g className="wa-body">
      <GroundShadow cx={58} rx={44} />
      <g className="wa-gun">
        <rect x={91} y={24.8} width={20} height={2.6} className="wa-dark" />
        <rect x={108} y={23.8} width={7} height={4.6} rx={0.8} className="wa-shade" />
        <path d="M93 18.8 H95.4 L96.4 25 H92.4 Z" className="wa-dark" />
      </g>
      <rect x={17} y={24.6} width={16} height={3.4} className="wa-dark" />
      <path d="M5 23.6 Q5 22 6.8 22 H20 L23 24.8 V28.6 H17 L12.4 39.6 Q11.8 41 10.2 41 H7 Q5 41 5 39 Z" className="wa-shade" />
      <path d="M8 25 V38" className="wa-line wa-detail" />
      <path d="M38 32 H45.6 L42.4 43.6 Q41.8 45 40.2 44.8 L36.6 44.2 Q35 43.8 35.4 42.2 Z" className="wa-dark" />
      <path d="M50.6 32 H59.6 L62.8 46.6 L54.2 48.4 Q51 40.6 50.6 32 Z" className="wa-dark" />
      <path d="M53.6 35 Q54.4 41.4 56.6 46.4" className="wa-shine wa-detail" />
      <path d="M31 22.4 H64 V33.6 H48 L46 31.6 H34 Q31 31.4 31 28.6 Z" className="wa-hull" />
      <path d="M33 27.6 H63 M52 24.6 H60 V26.2 H52 Z" className="wa-line wa-detail" />
      <path d="M45.6 32.8 V37 H51" className="wa-line" />
      <path d="M64 22 H91 Q92.4 22 92.4 23.4 V28.8 Q92.4 30.4 90.8 30.4 H64 Z" className="wa-shade" />
      <path d="M67 26.2 H70 M73 26.2 H76 M79 26.2 H82 M85 26.2 H88" className="wa-line wa-detail" />
      <path d="M72 30.4 H78 L77.2 40 Q77 41.4 75.4 41.4 H74 Q72.6 41.4 72.4 40 Z" className="wa-dark" />
      <rect x={34} y={20.6} width={57} height={1.8} className="wa-dark" />
      <path d="M41 20.6 V15.4 Q41 13.8 42.6 13.8 H57 Q58.6 13.8 58.6 15.4 V20.6 H55.4 V19 H44.2 V20.6 Z" className="wa-dark" />
      <rect x={56.2} y={14.8} width={2.6} height={3.4} rx={0.6} className="wa-glass" />
    </g>
  );
}

function SniperRifle() {
  return (
    <g className="wa-body">
      <GroundShadow cx={60} rx={50} />
      <g className="wa-gun">
        <rect x={74} y={24.2} width={38} height={2.6} className="wa-dark" />
        <rect x={74} y={24.4} width={36} height={0.8} className="wa-mid" />
        <rect x={109} y={23.2} width={8} height={4.6} rx={0.8} className="wa-shade" />
      </g>
      <path d="M79 29.4 L73 52.6 M81.4 29.4 L90.4 52.6" className="wa-strut" />
      <path d="M3 27.4 Q3 25.6 5 25.4 L25 24 Q28 24 30 26 L33 28.6 H72 Q82 28.4 84 26.6 V30 Q82 32.6 76 32.8 L48 33.8 L42.6 43 Q41.8 44.4 40.2 44 L35.8 42.6 Q34.4 42 34.8 40.4 L36 34.4 L29 32.6 L9 40.4 Q4.4 42 4 37.4 Z" className="wa-wood" />
      <path d="M9 27.6 L25 26.2 M52 31 H78" className="wa-shine wa-detail" />
      <rect x={3} y={27} width={2.4} height={13} rx={1} className="wa-tire" />
      <path d="M33 24.4 Q33 22.8 34.6 22.8 H72 L75 24.2 V28.8 H33 Z" className="wa-hull" />
      <path d="M37 24.6 L33.6 29.8" className="wa-strut" />
      <circle cx={33} cy={30.6} r={1.8} className="wa-dark" />
      <rect x={52} y={33} width={9} height={5} rx={0.8} className="wa-dark" />
      <path d="M42 20 H46 V23 H42 Z M60 20 H64 V23 H60 Z" className="wa-shade" />
      <path d="M33 13.6 H40 L42.6 15.2 H61 L65 12.4 H73 V21.6 H65 L61 19.4 H42.6 L40 20.6 H33 Z" className="wa-dark" />
      <path d="M43 16 H61" className="wa-shine wa-detail" />
      <rect x={50} y={12.4} width={4.4} height={3} rx={0.6} className="wa-shade" />
      <rect x={72} y={13.2} width={2.2} height={7.6} rx={0.9} className="wa-glass" />
    </g>
  );
}

const PROFILES = [AssaultRifle, Carbine, SniperRifle];

function SmallArmsArt({ variant = 0 }) {
  const Profile = PROFILES[variant];
  return <Profile />;
}

export default SmallArmsArt;
