import { useId } from 'react';

const CHAMBER = 'M45 41H115V58C115 82 85 94 82 109H78C75 94 45 82 45 58Z';

function TurnHourglass() {
  const id = useId();
  const glass = `${id}-glass`;
  const brass = `${id}-brass`;
  const upper = `${id}-upper`;
  const lower = `${id}-lower`;

  return (
    <svg className="gs-hourglass" viewBox="0 0 160 220" aria-hidden="true">
      <defs>
        <linearGradient id={glass} className="gs-hourglass-glass-paint">
          <stop offset="0" stopColor="currentColor" stopOpacity=".32" />
          <stop offset=".46" stopColor="currentColor" stopOpacity=".04" />
          <stop offset="1" stopColor="currentColor" stopOpacity=".19" />
        </linearGradient>
        <linearGradient id={brass} className="gs-hourglass-metal-paint">
          <stop offset="0" stopColor="currentColor" stopOpacity=".55" />
          <stop offset=".48" stopColor="currentColor" />
          <stop offset="1" stopColor="currentColor" stopOpacity=".55" />
        </linearGradient>
        <clipPath id={upper}><path d={CHAMBER} /></clipPath>
        <clipPath id={lower}><path d={CHAMBER} transform="rotate(180 80 110)" /></clipPath>
      </defs>
      <g className="gs-hourglass-body">
        <g className="gs-hourglass-glass" fill={`url(#${glass})`}>
          <path d={CHAMBER} />
          <path d={CHAMBER} transform="rotate(180 80 110)" />
          <path className="gs-hourglass-shine" d="M53 50v8c0 16 11 24 21 33M107 170v-8c0-16-11-24-21-33" />
        </g>
        <g clipPath={`url(#${upper})`}>
          <path className="gs-hourglass-top" d="M42 59Q80 66 118 59V115H42Z" />
        </g>
        <g clipPath={`url(#${lower})`}>
          <path className="gs-hourglass-bottom" d="M42 178Q66 173 80 165Q94 173 118 178V186H42Z" />
        </g>
        <path className="gs-hourglass-stream" d="M80 110v60" />
        <g className="gs-hourglass-metal" fill={`url(#${brass})`}>
          <path d="M34 28h92l8 7v4H26v-4Zm0 164h92l8-7v-4H26v4Z" />
          <path className="gs-hourglass-rims" d="M30 43h100M30 177h100" />
        </g>
      </g>
    </svg>
  );
}

export default TurnHourglass;
