import { GamePanel } from '../ui';
import BattleSideSwatch from './BattleSideSwatch';

function FrontScale({ scale, colors }) {
  const fillColor = scale.leader === 'defender' ? colors.defender : colors.attacker;
  return (
    <div className="br-front">
      <p className={`br-front-narrative tone-${scale.narrative.tone}`}><strong>{scale.narrative.title}</strong> <span>{scale.narrative.detail}</span></p>
      <svg className="br-front-svg" viewBox="0 0 100 14" preserveAspectRatio="none" role="img" aria-label={`Front: ${scale.positionText}`}>
        <rect className="br-front-track" x="0" y="4" width="100" height="6" />
        <rect x={scale.fill.from} y="4" width={scale.fill.width} height="6" fill={fillColor} />
        {scale.markers.map((marker) => <line key={marker.key} className={`br-front-tick tone-${marker.tone}`} x1={marker.percent} x2={marker.percent} y1="1" y2="13" />)}
        <rect className="br-front-head" x={Math.max(0, Math.min(99, scale.current - 0.6))} y="0" width="1.2" height="14" />
      </svg>
      <ol className="br-front-markers">
        {scale.markers.map((marker) => <li key={marker.key} className={`tone-${marker.tone}`}><b>{marker.label}</b> {marker.caption}</li>)}
      </ol>
    </div>
  );
}

function ContactSides({ sides, colors }) {
  return (
    <div className="br-contact">
      <p className="so-note">{sides.rule}</p>
      {[sides.attacker, sides.defender].map((side) => (
        <div key={side.key} className={`br-contact-side${side.isBroken ? ' is-broken' : ''}`}>
          <span className="br-contact-label"><BattleSideSwatch color={colors[side.key]} />{side.key === 'attacker' ? 'Napad' : 'Odbrana'} · <b>{side.text}</b> · {side.hint}</span>
          <svg className="br-contact-svg" viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true">
            <rect className="br-front-track" x="0" y="1" width="100" height="6" />
            <rect x="0" y="1" width={side.percent} height="6" fill={colors[side.key]} />
            <rect className="br-contact-threshold" x={Math.max(0, side.threshold - 0.4)} y="0" width="0.8" height="8" />
          </svg>
        </div>
      ))}
      <p className="so-note">Radijus bitke {sides.radiusKm} km · bitka susreta ne mijenja teritoriju; završava se padom strane na prag ili povlačenjem.</p>
    </div>
  );
}

function DuelRow({ row, colors }) {
  return (
    <li className={`br-duel-row leader-${row.leader}`}>
      <span className="br-duel-label">{row.label}<small>{row.verdict}</small></span>
      <b className="br-duel-value">{row.attacker.text}</b>
      <svg className="br-duel-svg" viewBox="0 0 100 10" preserveAspectRatio="none" role="img" aria-label={`${row.label}: napad ${row.attacker.percent}%, odbrana ${row.defender.percent}%`}>
        <rect x="0" y="0" width={row.attacker.percent} height="10" fill={colors.attacker} />
        <rect x={row.attacker.percent} y="0" width={row.defender.percent} height="10" fill={colors.defender} />
        <line className="br-duel-mid" x1="50" x2="50" y1="0" y2="10" />
      </svg>
      <b className="br-duel-value">{row.defender.text}</b>
    </li>
  );
}

// Front i odnos snaga u jednoj traci (REQ-SW-627): polozaj fronta (km²) ili snaga prema pragu u bitki susreta,
// pa odnos snaga po domenu kao suprotstavljeni stubici u bojama strana.
function BattleFrontBand({ scale, contactSides, duel, colors, footnote }) {
  return (
    <GamePanel className="br-band" eyebrow={contactSides ? 'Snaga strana' : 'Front'} title={contactSides ? 'Ko je bliži porazu' : 'Linija fronta i odnos snaga'} accent="red">
      {contactSides ? <ContactSides sides={contactSides} colors={colors} /> : <FrontScale scale={scale} colors={colors} />}
      {duel ? (
        <div className="br-duel">
          <span className="ui-eyebrow">Odnos snaga · {duel.source}</span>
          <ul>{duel.rows.map((row) => <DuelRow key={row.key} row={row} colors={colors} />)}</ul>
          {duel.estimate ? <p className="br-estimate">{duel.estimate}</p> : null}
        </div>
      ) : null}
      {footnote ? <p className="so-note">{footnote}</p> : null}
    </GamePanel>
  );
}

export default BattleFrontBand;
