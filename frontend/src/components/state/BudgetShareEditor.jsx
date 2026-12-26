import { EQUAL_BULK_SHARES, POT_DISPLAY, POT_OPTIONS, formatShareDelta } from '../../utils/confederationBudgetRequestUi';
import { describeShareTotal, focusShares, parseShare } from '../../utils/budgetShareDraftUi';
import { formatEur } from '../../utils/cityEconomyUi';
import { KomandaSymbol } from '../komanda';
import { GameButton } from '../ui';

function SpentCell({ spending, pot }) {
  const share = Number(spending.shares?.[pot.key] ?? 0);
  return (
    <td className="is-num ks-kf-rec-spent">
      <span>{formatEur(Number(spending.byPot?.[pot.key] ?? 0))}</span>
      <small>{spending.total > 0 ? `${share}%` : '—'}</small>
      <span className="ks-kf-spent-bar" aria-hidden="true"><span className={`is-${pot.tone}`} style={{ width: `${Math.min(100, share)}%` }} /></span>
    </td>
  );
}

// Raspodjela na pet kasa (REQ-SW-1478), ista za jednu republiku i za sve: brzi izbori, procenti i zbir.
// `current` je sadašnja raspodjela (za sve republike prosjek), a `spending` stanje i potrošnja jedne republike.
function BudgetShareEditor({ who, current, currentLabel, spending = null, caption, draft, editable, onChange }) {
  const total = describeShareTotal(draft);
  return (
    <div className="ks-kf-share-editor">
      {editable ? (
        <div className="ks-kf-share-presets" role="group" aria-label="Brzi izbor raspodjele">
          <span className="ks-kf-rec-label">Brzi izbor</span>
          <GameButton size="small" onClick={() => onChange({ ...current })}>Kao sada</GameButton>
          <GameButton size="small" onClick={() => onChange({ ...EQUAL_BULK_SHARES })}>Po 20%</GameButton>
          {POT_OPTIONS.map((pot) => (
            <GameButton key={pot.key} size="small" onClick={() => onChange(focusShares(draft, pot.key))}>+10% {POT_DISPLAY.find(({ key }) => key === pot.key).short}</GameButton>
          ))}
        </div>
      ) : null}
      <div className="ks-kf-rec-table-wrap">
        <table className="ks-kf-rec-table">
          {caption ? <caption>{caption}</caption> : null}
          <thead>
            <tr>
              <th>Kasa</th>
              {spending ? <th className="is-num">Stanje</th> : null}
              {spending ? <th className="is-num">Uloženo</th> : null}
              <th className="is-num">{currentLabel}</th>
              <th className="is-num">Tvoja preporuka</th>
              <th className="is-num">Razlika</th>
            </tr>
          </thead>
          <tbody>
            {POT_DISPLAY.map((pot) => {
              const now = Number(current?.[pot.key] ?? 0);
              const delta = Number(draft?.[pot.key] ?? 0) - now;
              return (
                <tr key={pot.key} className={delta ? 'is-changed' : undefined}>
                  <td><span className={`ks-kf-pot-name is-${pot.tone}`}><KomandaSymbol name={pot.tone} /><span>{pot.label}</span></span></td>
                  {spending ? <td className="is-num">{formatEur(Number(spending.balances?.[pot.key] ?? 0))}</td> : null}
                  {spending ? <SpentCell spending={spending} pot={pot} /> : null}
                  <td className="is-num">{now}%</td>
                  <td className="is-num">
                    <input className={delta ? 'is-draft-changed' : undefined} type="number" min="0" max="100" step="1" value={draft?.[pot.key] ?? 0}
                      disabled={!editable} aria-label={`${who}: preporuka za ${pot.label}`}
                      onChange={(event) => onChange({ ...draft, [pot.key]: parseShare(event.target.value) })} />
                    <span className="ks-kf-rec-unit">%</span>
                  </td>
                  <td className={`is-num ks-kf-rec-delta ${delta > 0 ? 'is-up' : delta < 0 ? 'is-down' : ''}`}>{formatShareDelta(delta)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className={`ks-kf-share-total ${total.valid ? 'is-ok' : 'is-bad'}`} role="status">{total.text}</p>
    </div>
  );
}

export default BudgetShareEditor;
