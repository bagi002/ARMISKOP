import { formatEur } from '../../../utils/cityEconomyUi';
import { CUSTOM_STYLE } from '../../../utils/governmentEngine';
import DirectivePlanSummary from './DirectivePlanSummary';
import DirectiveRuleList from './DirectiveRuleList';

// Pregled: stil rada, koliko sme da potrosi, pravila recima i sta bi uradio sledeceg poteza.
function DirectiveOverviewTab({ ministry, policy, draft, plan, rules, canEdit, onChange, onReplace, onOpenTab }) {
  const isCustom = draft.style === CUSTOM_STYLE;
  return (
    <div className="dir-tab-body">
      <div className="dir-field">
        <span className="dir-field-label">Kako radi</span>
        <div className="dir-styles" role="radiogroup" aria-label="Stil rada">
          {Object.entries(policy.styles).map(([key, style]) => (
            <button key={key} type="button" role="radio" aria-checked={draft.style === key} disabled={!canEdit}
              className={draft.style === key ? 'selected' : ''} onClick={() => onReplace(policy.applyStyle(draft, key))}>
              <strong>{style.label}</strong>
              <small>{style.hint}</small>
            </button>
          ))}
          <span className={`dir-style-custom ${isCustom ? 'selected' : ''}`} aria-hidden={!isCustom}>
            <strong>Prilagođen</strong>
            <small>{isCustom ? 'tvoja podešavanja' : 'mijenjaj u Ciljevima'}</small>
          </span>
        </div>
      </div>

      <label className="dir-field">
        <span className="dir-field-label">
          Koliko smije da potroši <strong>{draft.budgetSharePercent}%</strong> kase
          <em>{formatEur(plan?.available ?? 0)} ovog poteza</em>
        </span>
        <input type="range" className="dir-range" min="0" max="100" step="5" value={draft.budgetSharePercent} disabled={!canEdit}
          onChange={(event) => onChange({ budgetSharePercent: Number(event.target.value), style: CUSTOM_STYLE })} />
      </label>

      <div className="dir-field">
        <span className="dir-field-label">Pravila</span>
        <DirectiveRuleList does={rules.does} doesNot={rules.doesNot} />
      </div>

      <div className="dir-field">
        <span className="dir-field-label">Sljedećeg poteza bi uradio</span>
        <DirectivePlanSummary ministry={ministry} plan={plan} emptyText="Ne bi ništa uložio." />
      </div>

      <p className="dir-jump">
        Fino podešavanje:
        <button type="button" onClick={() => onOpenTab('goals')}>Ciljevi</button>
        <button type="button" onClick={() => onOpenTab('money')}>Novac</button>
        <button type="button" onClick={() => onOpenTab('cities')}>Gradovi</button>
      </p>
    </div>
  );
}

export default DirectiveOverviewTab;
