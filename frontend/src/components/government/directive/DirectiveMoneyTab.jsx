import { formatEur } from '../../../utils/cityEconomyUi';
import { CUSTOM_STYLE } from '../../../utils/governmentEngine';
import { MONEY_FIELDS } from '../../../utils/ministryDirectiveUi';
import DirectiveSwitch from './DirectiveSwitch';

const SURPLUS_TEXT = Object.freeze({
  industry: 'Poslije ciljeva troši do četvrtine kase i na fabrike i razvojne kompanije, i kad je takav cilj isključen.',
  infrastructure: 'Poslije ciljeva troši do četvrtine kase na infrastrukturu, i kad je takav cilj isključen.',
  education: 'Poslije ciljeva troši do četvrtine kase na univerzitete, i kad je takav cilj isključen.'
});

function MoneyRow({ label, description, value, unlimitedAtZero, disabled, onChange }) {
  const amount = Number(value) || 0;
  return (
    <label className="dir-money">
      <span className="dir-money-text">
        <strong>{label}</strong>
        <small>{description}</small>
      </span>
      <span className="dir-money-input">
        <input type="number" min="0" step="1000" value={amount} disabled={disabled}
          onChange={(event) => onChange(Math.max(0, Number(event.target.value) || 0))} />
        <em>{unlimitedAtZero && amount === 0 ? 'bez ograničenja' : formatEur(amount)}</em>
      </span>
    </label>
  );
}

// Novac: procenat kase, rezerva koju ne dira i ogranicenja po jednom ulaganju.
function DirectiveMoneyTab({ ministry, draft, plan, input, canEdit, onChange }) {
  return (
    <div className="dir-tab-body">
      <div className="dir-money-summary">
        <span>U kasi sada <strong>{formatEur(input.potNow ?? input.pot)}</strong></span>
        {input.potIncoming > 0 ? <span>Stiže ovog poteza <strong>+{formatEur(input.potIncoming)}</strong></span> : null}
        <span>Smije ovog poteza <strong>{formatEur(plan?.available ?? 0)}</strong></span>
        {ministry === 'education' && input.upkeep > 0 ? <span>Za održavanje <strong>{formatEur(input.upkeep)}</strong></span> : null}
      </div>
      <p className="dir-hint">
        Ministar ulaze na početku obračuna poteza, čim prihod (porez, fabrike, teritorija) stigne u kasu, pa računa sa
        kasom poslije priliva. Iznos koji stiže je procjena.
      </p>
      <label className="dir-field">
        <span className="dir-field-label">Najviše <strong>{draft.budgetSharePercent}%</strong> kase po potezu</span>
        <input type="range" className="dir-range" min="0" max="100" step="5" value={draft.budgetSharePercent} disabled={!canEdit}
          onChange={(event) => onChange({ budgetSharePercent: Number(event.target.value), style: CUSTOM_STYLE })} />
      </label>
      <DirectiveSwitch checked={draft.investSurplus !== false} disabled={!canEdit} onChange={(investSurplus) => onChange({ investSurplus })}
        title="Troši i višak" description={SURPLUS_TEXT[ministry]} />
      <MoneyRow label="Uvijek ostavi u kasi" description="Ovaj iznos ministar nikad ne troši." value={draft.reserve}
        disabled={!canEdit} onChange={(reserve) => onChange({ reserve })} />
      {MONEY_FIELDS[ministry].map((field) => (
        <MoneyRow key={field.key} label={field.label} description={field.description} value={draft[field.key]}
          unlimitedAtZero={field.unlimitedAtZero} disabled={!canEdit} onChange={(value) => onChange({ [field.key]: value })} />
      ))}
      <p className="dir-hint">Ograničenja važe za jedan potez; 0 znači bez ograničenja gdje je tako označeno.</p>
    </div>
  );
}

export default DirectiveMoneyTab;
