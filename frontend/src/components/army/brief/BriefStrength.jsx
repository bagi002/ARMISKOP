import { useMemo } from 'react';
import { buildArmyStrength } from '../../../utils/armyBriefUi';
import { formatRoundedNumber } from '../../../utils/displayNumber';
import { pickPlural } from '../../../utils/pluralUi';
import UnitSymbol from '../../units/UnitSymbol';
import { GameButton, GamePanel, SegmentFillBar } from '../../ui';

const UNITS = ['jedinica', 'jedinice', 'jedinica'];

function TypeRow({ row, color }) {
  const spec = useMemo(() => ({ unitType: row.key === 'mixed' ? null : row.key, dominantTypes: [], color, states: {} }), [row.key, color]);
  return (
    <tr>
      <th scope="row"><span className="ks-brief-type"><UnitSymbol spec={spec} size="sm" />{row.label}</span></th>
      <td className="ks-brief-count">{formatRoundedNumber(row.units)}</td>
      <td>{formatRoundedNumber(row.personnel)}</td>
      <td>{row.reserveUnits > 0 ? formatRoundedNumber(row.reserveUnits) : <span className="ks-army-none">—</span>}</td>
    </tr>
  );
}

function StrengthSplit({ label, tone, part, note }) {
  return (
    <div>
      <dt><i className={tone} aria-hidden="true" />{label}</dt>
      <dd>{formatRoundedNumber(part.personnel)}<small>{formatRoundedNumber(part.units)} {pickPlural(part.units, UNITS)}{note}</small></dd>
    </div>
  );
}

// „Koga imam“ (REQ-SW-1421): ljudi i jedinice, podjela na aktivni i rezervni sastav, pa broj jedinica po tipu.
function BriefStrength({ army, onOpenUnits }) {
  const strength = useMemo(() => buildArmyStrength(army.groups), [army.groups]);
  const { active, reserve, types } = strength;
  const share = (part) => (strength.personnel > 0 ? part.personnel / strength.personnel * 100 : 0);
  return (
    <GamePanel className="ks-brief-panel ks-brief-strength" aria-labelledby="pregled-sastav">
      <header className="army-card-head">
        <h2 id="pregled-sastav">Koga imam</h2>
        <div className="army-card-head-action"><GameButton size="small" variant="ghost" onClick={onOpenUnits}>Sve jedinice ›</GameButton></div>
      </header>
      <dl className="ks-brief-totals">
        <div><dt>Ljudstvo</dt><dd>{formatRoundedNumber(strength.personnel)}<small>{formatRoundedNumber(army.soldiers ?? 0)} sa puškom</small></dd></div>
        <div><dt>Jedinice</dt><dd>{formatRoundedNumber(strength.units)}</dd></div>
      </dl>
      {strength.units > 0 ? (
        <>
          <SegmentFillBar className="ks-brief-split-bar" label={`Aktivni sastav ${formatRoundedNumber(share(active))}%, rezervni ${formatRoundedNumber(share(reserve))}% ljudstva`}
            segments={[{ key: 'active', className: 'is-active', width: share(active) }, { key: 'reserve', className: 'is-formation', width: share(reserve) }]} />
          <dl className="ks-brief-split">
            <StrengthSplit label="Aktivni sastav" tone="is-active" part={active} />
            <StrengthSplit label="Rezervni sastav" tone="is-formation" part={reserve} note={reserve.changing > 0 ? ` · ${formatRoundedNumber(reserve.changing)} u prelazu` : ''} />
          </dl>
          <table className="ks-brief-table" aria-label="Jedinice po tipu">
            <thead><tr><th scope="col">Tip</th><th scope="col">Jedinica</th><th scope="col">Ljudi</th><th scope="col">U rezervnom</th></tr></thead>
            <tbody>{types.map((row) => <TypeRow key={row.key} row={row} color={army.stateColor} />)}</tbody>
          </table>
        </>
      ) : <p className="ks-army-calm">Vojska još nema jedinica. Novu jedinicu praviš na kartici Raspored.</p>}
    </GamePanel>
  );
}

export default BriefStrength;
