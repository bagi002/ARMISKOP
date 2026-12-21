import { Antenna, GroundShadow, Tracks, Wheels } from './weaponArtParts';
import { SmallArmsArt, TankArt } from './weaponArtSmallArmsTank';

// Kopnene siluete oklopnih vozila i artiljerije + ponovni izvoz (REQ-SW-1332, REQ-SW-1340).
function ArmoredArt({ variant = 0 }) {
  if (variant === 1) {
    // Gusjenični BVP sa kosim prednjim oklopom, kupolom 30 mm i lanserom POR.
    return (
      <g className="wa-body">
        <GroundShadow cx={58} cy={55} rx={47} ry={3} />
        <Antenna x={34} y={22} h={13} tilt={-3} />
        <g className="wa-gun">
          <rect x={68} y={19.8} width={34} height={2.5} rx={0.8} className="wa-dark" />
          <rect x={55} y={15.2} width={13} height={3.4} rx={0.8} className="wa-shade" />
        </g>
        <path d="M10 41 L18 26 H89 L106 36 L104 41 Z" />
        <path d="M18 26 H89 L99 32 H16 Z" className="wa-light" />
        <path d="M39 26 L44 17 H68 L74 26 Z" />
        <path d="M44 17 H68 L66 19.6 H46 Z" className="wa-light" />
        <rect x={76} y={27} width={9} height={3.4} rx={0.6} className="wa-glass" />
        <line x1={24} y1={28} x2={24} y2={39} className="wa-line" />
        <Tracks x={11} y={40} width={93} height={14} count={6} />
      </g>
    );
  }
  if (variant === 2) {
    // 6×6 izviđačko oklopno vozilo sa V-podom i daljinskom stanicom.
    return (
      <g className="wa-body">
        <GroundShadow cx={58} cy={54} rx={40} ry={3} />
        <Antenna x={27} y={26} h={13} tilt={-3} />
        <g className="wa-gun">
          <rect x={66} y={20.8} width={22} height={2.2} rx={0.7} className="wa-dark" />
        </g>
        <path d="M16 42 L20 30 H44 L50 25 H76 L86 30 L98 37 V43 L88 44 H26 Z" />
        <path d="M50 25 H76 L84 30 H47 Z" className="wa-light" />
        <path d="M74 27 L83 32 H72 Z" className="wa-glass" />
        <rect x={52} y={18} width={16} height={7} rx={1.6} className="wa-shade" />
        <rect x={14} y={31} width={4} height={9} rx={1} className="wa-dark" />
        <line x1={48} y1={27} x2={48} y2={42} className="wa-line" />
        <Wheels xs={[31, 55, 79]} y={45.5} r={7.2} />
      </g>
    );
  }
  // 8×8 oklopni transporter sa kupolom, otvorima i blatobranima.
  return (
    <g className="wa-body">
      <GroundShadow cx={59} cy={55} rx={48} ry={3} />
      <Antenna x={25} y={24} h={12} tilt={-2} />
      <g className="wa-gun">
        <rect x={68} y={20.5} width={29} height={2.5} rx={0.8} className="wa-dark" />
      </g>
      <path d="M10 43 L16 26 H86 L106 36 V44 H14 Z" />
      <path d="M16 26 H86 L98 32 H14 Z" className="wa-light" />
      <path d="M46 26 L50 18 H68 L73 26 Z" />
      <rect x={52} y={18.8} width={15} height={2.2} rx={0.5} className="wa-light" />
      <rect x={76} y={28} width={9} height={3.6} rx={0.6} className="wa-glass" />
      <rect x={24} y={30.5} width={8} height={4} rx={0.7} className="wa-glass" />
      <rect x={36} y={30.5} width={8} height={4} rx={0.7} className="wa-glass" />
      <path d="M18 39 H100" className="wa-line" />
      <Wheels xs={[25, 48, 72, 94]} y={46} r={7.2} />
    </g>
  );
}

function ArtilleryArt({ variant = 0 }) {
  if (variant === 1) {
    // Vučena haubica sa štitom, dvokrakim lafetom i kočnicom cijevi.
    return (
      <g className="wa-body">
        <GroundShadow cx={55} cy={54} rx={42} ry={2.8} />
        <path d="M14 49 L44 37 H72 L77 40 L70 43 H46 L18 51 Z" className="wa-shade" />
        <rect x={10} y={47} width={8} height={5} rx={1} className="wa-dark" />
        <path d="M48 37 L53 23 H62 L66 37 Z" />
        <path d="M53 23 H62 L60 27 H52 Z" className="wa-light" />
        <g className="wa-gun">
          <g transform="rotate(-28 58 26)">
            <rect x={54} y={23} width={56} height={3.8} rx={1.1} className="wa-dark" />
            <rect x={58} y={20} width={22} height={3} rx={1} className="wa-shade" />
            <rect x={106} y={21.8} width={7} height={6.2} rx={1} className="wa-light" />
          </g>
          <circle cx={109} cy={3.5} r={5} className="wa-flash" />
        </g>
        <Wheels xs={[56]} y={44} r={9.5} />
      </g>
    );
  }
  if (variant === 2) {
    // Višecijevni bacač raketa (VBR) na kamionu sa stabilizatorima.
    return (
      <g className="wa-body">
        <GroundShadow cx={58} cy={54} rx={46} ry={3} />
        <path d="M12 36 H104 V44 H12 Z" className="wa-shade" />
        <path d="M74 36 V24 H94 L104 33 V36 Z" />
        <path d="M84 26 H93 L100 32.5 H84 Z" className="wa-glass" />
        <rect x={14} y={43} width={5} height={7} rx={0.8} className="wa-dark" />
        <g className="wa-gun">
          <g transform="rotate(-28 42 32)">
            <rect x={24} y={18} width={44} height={14} rx={1.5} />
            <rect x={24} y={18} width={44} height={3.2} rx={1} className="wa-light" />
            <line x1={26} y1={23} x2={66} y2={23} className="wa-line" />
            <line x1={26} y1={27} x2={66} y2={27} className="wa-line" />
            <rect x={67} y={19} width={3} height={12} rx={0.6} className="wa-dark" />
          </g>
          <circle cx={72} cy={12} r={5} className="wa-flash" />
        </g>
        <Wheels xs={[26, 46, 66, 91]} y={46} r={6.4} />
      </g>
    );
  }
  // Samohodna haubica 155 mm sa masivnom zadnjom kupolom.
  return (
    <g className="wa-body">
      <GroundShadow cx={56} cy={55} rx={45} ry={3} />
      <Antenna x={28} y={20} h={12} tilt={-2} />
      <g className="wa-gun">
        <g transform="rotate(-22 64 24)">
          <rect x={58} y={21.5} width={56} height={4} rx={1.1} className="wa-dark" />
          <rect x={82} y={20.2} width={10} height={6.6} rx={1.4} className="wa-shade" />
          <rect x={111} y={20.5} width={6.5} height={6} rx={0.8} className="wa-light" />
        </g>
        <circle cx={114} cy={6} r={5.5} className="wa-flash" />
      </g>
      <path d="M12 42 L19 32 H88 L95 42 Z" />
      <path d="M19 32 H88 L84 35 H21 Z" className="wa-light" />
      <path d="M22 32 V19 H68 L74 32 Z" />
      <path d="M22 19 H68 L70 22 H22 Z" className="wa-light" />
      <rect x={12} y={39} width={6} height={6} rx={1} className="wa-dark" />
      <Tracks x={12} y={40} width={82} height={14} count={6} />
    </g>
  );
}

export { ArmoredArt, ArtilleryArt, SmallArmsArt, TankArt, Wheels };
