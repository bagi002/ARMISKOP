import { GroundShadow, Wheels } from './weaponArtParts';

// Detaljne vazdušne i PVO siluete; 3 profila po kategoriji (REQ-SW-1332, REQ-SW-1340).
function PvoArt({ variant = 0 }) {
  if (variant === 1) {
    // Teški PVO lanser sa 4 podignute cijevi raketa i stabilizatorima.
    return (
      <g className="wa-body">
        <GroundShadow cx={58} cy={54} rx={46} ry={3} />
        <rect x={14} y={34} width={92} height={9} rx={1.5} className="wa-shade" />
        <path d="M84 34 V24 H100 L108 32 V34 Z" />
        <path d="M91 25.5 H99 L105 31.5 H91 Z" className="wa-glass" />
        <g transform="rotate(-38 50 28)">
          <rect x={28} y={13} width={44} height={4.4} rx={1.5} />
          <rect x={28} y={19} width={44} height={4.4} rx={1.5} className="wa-light" />
          <rect x={28} y={25} width={44} height={4.4} rx={1.5} />
          <rect x={70} y={13.4} width={4} height={3.6} rx={1} className="wa-accent" />
          <rect x={70} y={19.4} width={4} height={3.6} rx={1} className="wa-accent" />
          <rect x={70} y={25.4} width={4} height={3.6} rx={1} className="wa-accent" />
        </g>
        <rect x={16} y={42} width={5} height={7} rx={0.8} className="wa-dark" />
        <Wheels xs={[28, 50, 72, 95]} y={46} r={6} />
      </g>
    );
  }
  if (variant === 2) {
    // Mobilni radarski sistem za osmatranje i navođenje.
    return (
      <g className="wa-body">
        <GroundShadow cx={58} cy={54} rx={46} ry={3} />
        <rect x={10} y={34} width={94} height={10} rx={2} className="wa-shade" />
        <rect x={16} y={24} width={28} height={10} rx={1.5} />
        <rect x={20} y={27} width={8} height={4} rx={0.6} className="wa-glass" />
        <rect x={54} y={14} width={6} height={20} className="wa-dark" />
        <g className="wa-radar">
          <path d="M32 14 Q57 26 82 14 L78 8 Q57 17 36 8 Z" />
          <path d="M36 8 Q57 17 78 8" className="wa-line" />
          <circle cx={57} cy={9} r={3.2} className="wa-accent" />
        </g>
        <Wheels xs={[24, 48, 72, 92]} y={46} r={6.2} />
      </g>
    );
  }
  // Samohodni PVO sistem (kamion + dvostruki lanser raketa + radar).
  return (
    <g className="wa-body">
      <GroundShadow cx={58} cy={54} rx={47} ry={3} />
      <rect x={10} y={33} width={76} height={11} rx={1.8} className="wa-shade" />
      <path d="M84 33 V23 H99 L109 32 V44 H84 Z" />
      <path d="M90 25 H98 L105 31.5 H90 Z" className="wa-glass" />
      <g transform="rotate(-28 48 29)">
        <rect x={28} y={17} width={44} height={5.2} rx={1.8} />
        <rect x={28} y={24} width={44} height={5.2} rx={1.8} className="wa-light" />
        <path d="M72 17.5 L78 19.6 L72 21.7 Z" className="wa-accent" />
        <path d="M72 24.5 L78 26.6 L72 28.7 Z" className="wa-accent" />
      </g>
      <rect x={18} y={16} width={3.4} height={17} className="wa-dark" />
      <g className="wa-radar">
        <path d="M9 11 Q19.7 19 30 11 L28 8 Q19.7 13 11 8 Z" />
        <circle cx={19.7} cy={10} r={2} className="wa-accent" />
      </g>
      <Wheels xs={[24, 46, 67, 95]} y={46} r={6.2} />
    </g>
  );
}

function HelicopterArt({ variant = 0 }) {
  if (variant === 1) {
    // Teški transportni helikopter sa dvostrukim tandem rotorom.
    return (
      <g className="wa-body">
        <GroundShadow cx={60} cy={53} rx={38} ry={2.4} />
        <rect x={6} y={14} width={50} height={3} rx={1.5} className="wa-rotor" />
        <rect x={64} y={14} width={50} height={3} rx={1.5} className="wa-rotor" />
        <rect x={29} y={16.5} width={4.2} height={9} className="wa-dark" />
        <rect x={86} y={16.5} width={4.2} height={9} className="wa-dark" />
        <path d="M16 32 Q20 24 38 24 H84 Q102 24 106 32 L98 42 H24 Z" />
        <path d="M24 25 H96 L99 28 H21 Z" className="wa-light" />
        <path d="M84 26 Q98 26 102 33 H86 Z" className="wa-glass" />
        {[38, 49, 60, 71].map((x) => <rect key={x} x={x} y={31} width={6} height={4.5} rx={1} className="wa-glass" />)}
        <Wheels xs={[32, 88]} y={45} r={4} />
      </g>
    );
  }
  if (variant === 2) {
    // Jurišni borbeni helikopter sa stepenastom kabinom i krilcima za rakete.
    return (
      <g className="wa-body">
        <GroundShadow cx={62} cy={53} rx={36} ry={2.2} />
        <rect x={14} y={11} width={78} height={3} rx={1.5} className="wa-rotor" />
        <rect x={51} y={13.5} width={4} height={9} className="wa-dark" />
        <path d="M20 35 L32 25 L48 21 H68 L80 28 L112 24 L112 29 L78 36 L68 41 H34 Z" />
        <path d="M36 26 L48 22 H66 L64 29 H36 Z" className="wa-glass" />
        <path d="M40 31 H64 L60 36 H40 Z" className="wa-shade" />
        <rect x={18} y={38} width={16} height={2.4} rx={0.8} className="wa-dark" />
        <rect x={44} y={34} width={18} height={4.5} rx={1} className="wa-dark" />
        <circle cx={112} cy={23} r={5.8} className="wa-tail-rotor" />
        <Wheels xs={[38, 72]} y={44} r={3.6} />
      </g>
    );
  }
  // Višenamjenski transportni helikopter sa skijama i repnim rotorom.
  return (
    <g className="wa-body">
      <GroundShadow cx={58} cy={55} rx={34} ry={2.2} />
      <rect x={12} y={12} width={86} height={3} rx={1.5} className="wa-rotor" />
      <rect x={53} y={14.5} width={4} height={9} className="wa-dark" />
      <path d="M24 33 Q28 22 50 22 H68 L82 28 L112 24 L114 31 L82 38 L66 44 H36 Q24 44 24 33 Z" />
      <path d="M32 23 H68 L76 26 H28 Z" className="wa-light" />
      <path d="M26 32 Q29 24 44 24 V33 Z" className="wa-glass" />
      <rect x={50} y={29} width={16} height={10} rx={1} className="wa-shade" />
      <circle cx={112} cy={24} r={6.2} className="wa-tail-rotor" />
      <rect x={32} y={50.5} width={42} height={2.6} rx={1.2} className="wa-dark" />
      <line x1={40} y1={43} x2={40} y2={50.5} className="wa-line" strokeWidth="2.2" />
      <line x1={64} y1={43} x2={64} y2={50.5} className="wa-line" strokeWidth="2.2" />
    </g>
  );
}

function AircraftArt({ variant = 0 }) {
  if (variant === 1) {
    // Delta presretač sa iglastim nosom, velikim delta krilom i visokim repom.
    return (
      <g className="wa-body">
        <path d="M2 34 L16 29.5 L16 38.5 Z" className="wa-flame" />
        <path d="M16 30 L32 27 H90 L116 34 L90 40 H32 L16 37 Z" />
        <path d="M32 27 H90 L108 32 H30 Z" className="wa-light" />
        <path d="M74 27 Q85 18 96 28 Z" className="wa-glass" />
        <path d="M26 28 L16 9 H29 L46 28 Z" />
        <path d="M34 39 H78 L58 54 H30 Z" className="wa-shade" />
        <path d="M54 41 H74 L78 44 H54 Z" className="wa-dark" />
      </g>
    );
  }
  if (variant === 2) {
    // Jurišni avion za podršku sa ravnim krilima i podvesnim naoružanjem.
    return (
      <g className="wa-body">
        <path d="M8 31 H102 Q115 31 116 35 Q115 39 102 39 H8 Z" />
        <path d="M14 31 H102 Q111 31 112 33.5 H14 Z" className="wa-light" />
        <path d="M74 31 Q86 20 99 31 Z" className="wa-glass" />
        <path d="M24 31 L14 14 H26 L42 31 Z" />
        <rect x={28} y={24} width={22} height={8} rx={3.5} className="wa-shade" />
        <path d="M40 39 H80 L70 50 H44 Z" className="wa-shade" />
        <rect x={48} y={40} width={8} height={6} rx={1} className="wa-dark" />
        <rect x={64} y={40} width={8} height={6} rx={1} className="wa-dark" />
        <rect x={113} y={34.5} width={5} height={2} rx={0.5} className="wa-accent" />
      </g>
    );
  }
  // Višenamjenski lovac sa strijelastim krilima, kapljastom kabinom i naknadnim sagorijevanjem.
  return (
    <g className="wa-body">
      <path d="M1 35 L15 30 L15 40 Z" className="wa-flame" />
      <path d="M14 31 L28 28 H84 Q104 28 117 34 Q104 40 84 40 H28 L14 37 Z" />
      <path d="M28 28 H84 Q102 28 111 32 H26 Z" className="wa-light" />
      <path d="M72 28 Q85 18 98 29 Z" className="wa-glass" />
      <path d="M20 29 L11 9 H23 L38 29 Z" />
      <path d="M15 9 H22 L28 20 H20 Z" className="wa-light" />
      <path d="M44 38 H74 L56 53 H42 Z" className="wa-shade" />
      <path d="M18 37 H32 L24 46 H18 Z" className="wa-dark" />
      <line x1={62} y1={34} x2={92} y2={34} className="wa-line" />
    </g>
  );
}

export { AircraftArt, HelicopterArt, PvoArt };
