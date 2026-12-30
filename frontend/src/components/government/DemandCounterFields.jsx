import { FOREIGN_AUTONOMY_ORDER, resolveForeignAutonomy } from '../../../../shared/confederation/foreignAutonomyPolicy.js';
import { UNIVERSITY_CONTROL_ORDER, resolveUniversityControl } from '../../../../shared/confederation/universityControlPolicy.js';
import { CONTRIBUTION_BASIS_LABEL } from '../../utils/memberRightsUi';
import { FOREIGN_AUTONOMY_OPTIONS, UNIVERSITY_CONTROL_OPTIONS } from '../../utils/universityControlUi';
import WeaponLimitFields from '../state/WeaponLimitFields';

// Nudi se važeći stepen i sve iznad njega; kontraponuda ne oduzima već dato pravo.
const fromCurrent = (options, order, current) => options.slice(order.indexOf(current));

// Uslovi kontraponude (REQ-SW-1501): doprinos i samo ona prava koja republika traži.
function DemandCounterFields({ terms, draft, name, disabled, onChange }) {
  const values = { ...terms.initial, ...draft };
  const { keys, rights } = terms;
  const hasArmy = keys.includes('army') ? values.armyAllowed : true;
  const select = (key, label, options) => (
    <label className="gov-decision-field">
      <span>{label}</span>
      <select value={values[key]} disabled={disabled} aria-label={`${label}: ${name}`} onChange={(event) => onChange({ [key]: event.target.value })}>
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </label>
  );
  const check = (key, label) => (
    <label className="gov-decision-check">
      <input type="checkbox" checked={values[key]} disabled={disabled} aria-label={`${label}: ${name}`} onChange={(event) => onChange({ [key]: event.target.checked })} />
      <span>{label}</span>
    </label>
  );
  return (
    <div className="demand-counter-fields">
      {terms.hasContribution ? (
        <label className="gov-decision-field">
          <span>Doprinos ({CONTRIBUTION_BASIS_LABEL})</span>
          <input type="number" min={0} max={100} step={1} value={values.percent} disabled={disabled} aria-label={`Doprinos koji nudiš: ${name}`}
            onChange={(event) => onChange({ percent: event.target.value })} />
        </label>
      ) : null}
      {keys.includes('un') ? check('unAllowed', 'Dozvoli članstvo u UN') : null}
      {keys.includes('army') && !rights?.armyAllowed ? check('armyAllowed', 'Dozvoli sopstvenu vojsku') : null}
      {keys.includes('army') && values.armyAllowed ? (
        <label className="gov-decision-field">
          <span>Najviše vojnika</span>
          <input type="number" min={0} step={1} placeholder="bez ograničenja" value={values.armyLimit} disabled={disabled} aria-label={`Najviše vojnika: ${name}`}
            onChange={(event) => onChange({ armyLimit: event.target.value })} />
        </label>
      ) : null}
      {keys.includes('universities') ? select('universityControl', 'Univerziteti', fromCurrent(UNIVERSITY_CONTROL_OPTIONS, UNIVERSITY_CONTROL_ORDER, rights ? resolveUniversityControl(rights) : UNIVERSITY_CONTROL_ORDER[0])) : null}
      {keys.includes('foreign') ? select('foreignAutonomy', 'Spoljni poslovi', fromCurrent(FOREIGN_AUTONOMY_OPTIONS, FOREIGN_AUTONOMY_ORDER, rights ? resolveForeignAutonomy(rights) : FOREIGN_AUTONOMY_ORDER[0])) : null}
      {keys.includes('weapons') && hasArmy ? (
        <fieldset className="member-weapon-limits">
          <legend>Najviše teškog naoružanja</legend>
          <WeaponLimitFields values={values.weapons} disabled={disabled} ownerName={name}
            onChange={(category, value) => onChange({ weapons: { ...values.weapons, [category]: value } })} />
        </fieldset>
      ) : null}
    </div>
  );
}

export default DemandCounterFields;
