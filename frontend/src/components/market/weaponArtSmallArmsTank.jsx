import { Antenna, GroundShadow, Tracks } from './weaponArtParts';

// Detaljne siluete pušaka i tenkova; 3 profila po kategoriji (REQ-SW-1332, REQ-SW-1340).
function SmallArmsArt({ variant = 0 }) {
  if (variant === 1) {
    // Moderna karabin / bullpup puška sa optikom i taktičkom šinom.
    return (
      <g className="wa-body">
        <GroundShadow cx={60} cy={51} rx={42} ry={2.4} />
        <g className="wa-gun">
          <rect x={68} y={24.5} width={38} height={3} rx={0.8} className="wa-dark" />
          <rect x={105} y={23.8} width={6} height={4.4} rx={0.8} className="wa-shade" />
          <rect x={76} y={27.5} width={16} height={1.8} rx={0.6} className="wa-shade" />
        </g>
        <path d="M12 24 H69 V32.5 H50 L45 38 H34 L29 33 H16 L12 39 H7 V27 Z" />
        <path d="M13 24.5 H68 V26.8 H13 Z" className="wa-light" />
        <path d="M36 32.5 H44 L41 47 H33 Z" className="wa-shade" />
        <path d="M58 32.5 H64 L62 41 H57 Z" className="wa-dark" />
        <path d="M22 33 H29 L26 42 H20 Z" className="wa-dark" />
        <rect x={34} y={19.5} width={22} height={4} rx={1} className="wa-dark" />
        <rect x={40} y={18.5} width={10} height={1.6} rx={0.5} className="wa-glass" />
        <line x1={26} y1={26} x2={66} y2={26} className="wa-line" />
        <rect x={48} y={27.5} width={10} height={2.5} rx={0.5} className="wa-shade" />
      </g>
    );
  }
  if (variant === 2) {
    // Snajperska / DMR puška sa dvonošcem i velikom optikom.
    return (
      <g className="wa-body">
        <GroundShadow cx={60} cy={51} rx={48} ry={2.4} />
        <g className="wa-gun">
          <rect x={68} y={21.5} width={42} height={2.8} rx={0.8} className="wa-dark" />
          <rect x={109} y={20.5} width={7} height={4.8} rx={0.9} className="wa-shade" />
        </g>
        <path d="M6 25 H22 L28 21 H72 V29 H48 L43 34 H31 L24 31 L16 39 H6 V29 Z" />
        <path d="M11 28 H19 V33 H11 Z" className="wa-dark" />
        <path d="M28 21.6 H71 V23.6 H28 Z" className="wa-light" />
        <path d="M48 29 H58 L62 43 H53 Z" className="wa-dark" />
        <path d="M77 27 L86 48 M79 27 L71 48" className="wa-line" strokeWidth="1.8" />
        <rect x={31} y={13.5} width={30} height={5.2} rx={1.6} className="wa-dark" />
        <circle cx={60.5} cy={16.1} r={2.4} className="wa-glass" />
        <circle cx={32} cy={16.1} r={1.8} className="wa-glass" />
        <rect x={38} y={18.7} width={4} height={2.8} className="wa-shade" />
        <rect x={51} y={18.7} width={4} height={2.8} className="wa-shade" />
      </g>
    );
  }
  // Klasična jurišna puška (AK silueta: drveni kundak, zakrivljeni okvir, gasni cilindar).
  return (
    <g className="wa-body">
      <GroundShadow cx={60} cy={51} rx={44} ry={2.4} />
      <g className="wa-gun">
        <rect x={72} y={24} width={36} height={2.9} rx={0.8} className="wa-dark" />
        <rect x={74} y={20.8} width={22} height={2.6} rx={0.8} className="wa-shade" />
        <path d="M100 18 H103 V24 H100 Z" className="wa-dark" />
        <rect x={107.5} y={23.2} width={5.5} height={4.4} rx={0.7} className="wa-shade" />
      </g>
      <path d="M5 29 L24 23 H74 V30.5 H46 L40 35.5 H31 L25 32.5 L8 39 L4 35 Z" />
      <path d="M25 23.6 H73 V25.8 H25 Z" className="wa-light" />
      <path d="M52 24 H71 V30 H52 Z" className="wa-shade" />
      <path d="M35 31 H42 L39 44 H32 Z" className="wa-dark" />
      <path d="M47 30.5 H56 Q60 40 65 48 L57 49 Q52 40 47 30.5 Z" className="wa-dark" />
      <rect x={38} y={20.2} width={14} height={3} rx={0.6} className="wa-shade" />
      <line x1={27} y1={27.5} x2={50} y2={27.5} className="wa-line" />
    </g>
  );
}

function TankArt({ variant = 0 }) {
  if (variant === 1) {
    // Istočni MBT niskog profila sa oblo izlivenom kupolom i buradima goriva.
    return (
      <g className="wa-body">
        <GroundShadow cx={58} cy={55} rx={48} ry={3} />
        <Antenna x={43} y={22} h={14} tilt={-4} />
        <g className="wa-gun">
          <rect x={76} y={24.2} width={40} height={3.2} rx={1.1} className="wa-dark" />
          <rect x={92} y={23.2} width={9} height={5.2} rx={1.5} className="wa-shade" />
          <rect x={113} y={23.8} width={3.5} height={4} rx={0.6} className="wa-light" />
        </g>
        <path d="M10 42 L20 33 H96 L108 42 Z" />
        <path d="M20 33 H96 L92 36 H22 Z" className="wa-light" />
        <rect x={11} y={29} width={9} height={5} rx={1.5} className="wa-dark" />
        <path d="M35 33 Q40 21 59 21 Q78 21 84 33 Z" />
        <path d="M40 24 Q59 20 75 24 L78 27 Q59 24 38 27 Z" className="wa-light" />
        <rect x={68} y={26} width={11} height={4.5} rx={0.8} className="wa-shade" />
        <rect x={49} y={18.5} width={12} height={2.8} rx={0.8} className="wa-dark" />
        <rect x={62} y={19.5} width={3.5} height={2} rx={0.4} className="wa-glass" />
        <Tracks x={10} y={40} width={96} height={14} count={6} />
      </g>
    );
  }
  if (variant === 2) {
    // Kompaktni / klasični tenk sa višom kupolom i kupolom komandira.
    return (
      <g className="wa-body">
        <GroundShadow cx={58} cy={54.5} rx={38} ry={3} />
        <Antenna x={44} y={19} h={11} tilt={-2} />
        <g className="wa-gun">
          <rect x={71} y={21} width={31} height={3.2} rx={1} className="wa-dark" />
          <rect x={99} y={20} width={5} height={5.2} rx={1} className="wa-shade" />
        </g>
        <path d="M22 40 L30 29 H84 L94 40 Z" />
        <path d="M30 29 H84 L80 32.5 H32 Z" className="wa-light" />
        <path d="M40 29 L46 17 H69 L75 29 Z" />
        <path d="M46 17 H69 L67 20 H48 Z" className="wa-light" />
        <rect x={49} y={13} width={11} height={4} rx={1} className="wa-shade" />
        <circle cx={68} cy={22.5} r={2.1} className="wa-glass" />
        <line x1={38} y1={34} x2={79} y2={34} className="wa-line" />
        <Tracks x={20} y={39} width={76} height={14} count={5} />
      </g>
    );
  }
  // Moderni MBT sa kosim kompozitnim oklopom, ERA blokovima i topom 120 mm.
  return (
    <g className="wa-body">
      <GroundShadow cx={58} cy={55} rx={48} ry={3.1} />
      <Antenna x={38} y={20} h={14} tilt={-3} />
      <Antenna x={44} y={20} h={10} tilt={-2} />
      <g className="wa-gun">
        <rect x={78} y={22.4} width={38} height={3.5} rx={1.1} className="wa-dark" />
        <rect x={93} y={21.4} width={10} height={5.5} rx={1.6} className="wa-shade" />
        <rect x={113.5} y={22} width={3} height={4.3} rx={0.5} className="wa-light" />
      </g>
      <path d="M12 41 L20 31 H94 L106 41 Z" />
      <path d="M20 31 H94 L89 34 H22 Z" className="wa-light" />
      <path d="M30 31 L36 19 H76 L85 26 L79 31 Z" />
      <path d="M36 19 H76 L82 23.5 H38 Z" className="wa-light" />
      <rect x={31} y={22} width={8} height={6} rx={0.6} className="wa-shade" />
      <rect x={63} y={21.5} width={10} height={3.2} rx={0.5} className="wa-dark" />
      <rect x={49} y={15.2} width={12} height={3.8} rx={0.8} className="wa-shade" />
      <rect x={58} y={16} width={3} height={2} rx={0.4} className="wa-glass" />
      <path d="M18 35 H96" className="wa-line" />
      <Tracks x={11} y={40} width={94} height={14} count={6} />
    </g>
  );
}

export { SmallArmsArt, TankArt };
