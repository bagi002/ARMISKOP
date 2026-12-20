import { Wheels } from './weaponArtGround';

// Vazdušne i PVO siluete; varijanta prati id artikla (REQ-SW-1332).
function PvoArt({ variant = 0 }) {
  if (variant === 1) {
    return (
      <g className="wa-body">
        <rect x={18} y={34} width={64} height={10} rx={2} />
        <path d="M82 44 V30 H100 L108 38 V44 Z" />
        <g transform="rotate(-40 50 28)">
          <rect x={34} y={14} width={36} height={4} rx={2} />
          <rect x={34} y={20} width={36} height={4} rx={2} />
          <rect x={34} y={26} width={36} height={4} rx={2} />
        </g>
        <Wheels xs={[30, 52, 74, 96]} y={47} r={5.5} />
      </g>
    );
  }
  if (variant === 2) {
    return (
      <g className="wa-body">
        <rect x={10} y={36} width={88} height={8} rx={2} />
        <rect x={46} y={12} width={6} height={24} />
        <g className="wa-radar"><path d="M28 12 Q49 24 70 12 L66 8 Q49 16 32 8 Z" /></g>
        <circle cx={49} cy={10} r={3} className="wa-hub" />
        <Wheels xs={[24, 48, 72, 92]} y={47} r={6} />
      </g>
    );
  }
  return (
    <g className="wa-body">
      <rect x={12} y={32} width={72} height={11} rx={2} />
      <path d="M84 43 V28 H98 L107 37 V43 Z" />
      <g transform="rotate(-28 46 30)">
        <rect x={30} y={18} width={40} height={5} rx={2.5} />
        <rect x={30} y={25} width={40} height={5} rx={2.5} />
      </g>
      <rect x={18} y={16} width={3} height={16} />
      <g className="wa-radar"><path d="M10 10 Q19 18 28 10 L26 8 Q19 13 12 8 Z" /></g>
      <Wheels xs={[26, 46, 66, 94]} y={46} r={6} />
    </g>
  );
}

function HelicopterArt({ variant = 0 }) {
  if (variant === 1) {
    return (
      <g className="wa-body">
        <rect x={8} y={16} width={48} height={3} rx={1.5} className="wa-rotor" />
        <rect x={64} y={16} width={48} height={3} rx={1.5} className="wa-rotor" />
        <rect x={28} y={18} width={4} height={8} />
        <rect x={84} y={18} width={4} height={8} />
        <path d="M18 30 H98 L92 42 H24 Z" />
        <path d="M40 32 H52 V40 H40 Z" className="wa-hub" />
      </g>
    );
  }
  if (variant === 2) {
    return (
      <g className="wa-body">
        <rect x={22} y={12} width={70} height={2.6} rx={1.3} className="wa-rotor" />
        <rect x={54} y={14} width={3} height={8} />
        <path d="M36 30 L48 24 H70 L78 32 L70 40 H46 Z" />
        <path d="M70 30 L112 26 L112 30 L74 36 Z" />
        <circle cx={111} cy={24} r={5} className="wa-tail-rotor" />
        <rect x={40} y={42} width={28} height={2} rx={1} />
      </g>
    );
  }
  return (
    <g className="wa-body">
      <rect x={14} y={14} width={86} height={3} rx={1.5} className="wa-rotor" />
      <rect x={54} y={16} width={4} height={8} />
      <ellipse cx={54} cy={34} rx={26} ry={11} />
      <path d="M76 31 L112 27 L112 32 L78 40 Z" />
      <circle cx={111} cy={26} r={6} className="wa-tail-rotor" />
      <path d="M36 32 Q40 25 50 25 L50 33 Z" className="wa-hub" />
      <rect x={34} y={51} width={42} height={2.5} rx={1.2} />
      <rect x={42} y={44} width={2.5} height={8} />
      <rect x={66} y={44} width={2.5} height={8} />
    </g>
  );
}

function AircraftArt({ variant = 0 }) {
  if (variant === 1) {
    return (
      <g className="wa-body">
        <path d="M4 34 L16 30 L16 38 Z" className="wa-flame" />
        <path d="M16 32 L30 28 H90 L112 34 L90 40 H30 L16 36 Z" />
        <path d="M70 28 L86 16 H96 L84 28 Z" className="wa-hub" />
        <path d="M28 28 L18 8 H30 L46 28 Z" />
        <path d="M40 40 H78 L62 54 H36 Z" />
      </g>
    );
  }
  if (variant === 2) {
    return (
      <g className="wa-body">
        <path d="M10 34 H108 Q116 34 116 36 Q116 40 108 40 H10 Z" />
        <path d="M78 28 Q90 20 102 30 Z" className="wa-hub" />
        <path d="M24 34 L8 18 H20 L42 34 Z" />
        <path d="M36 40 H84 L70 52 H42 Z" />
        <rect x={48} y={40} width={6} height={8} rx={1} className="wa-dark" />
        <rect x={68} y={40} width={6} height={8} rx={1} className="wa-dark" />
      </g>
    );
  }
  return (
    <g className="wa-body">
      <path d="M2 35 L14 31 L14 39 Z" className="wa-flame" />
      <path d="M14 33 L26 29 H84 Q104 29 116 34 Q104 39 84 39 H26 L14 37 Z" />
      <path d="M76 29 Q86 21 96 29 Z" className="wa-hub" />
      <path d="M20 29 L12 10 H22 L38 29 Z" />
      <path d="M44 37 H70 L54 53 H42 Z" />
      <path d="M18 36 H30 L24 44 H18 Z" />
    </g>
  );
}

export { AircraftArt, HelicopterArt, PvoArt };
