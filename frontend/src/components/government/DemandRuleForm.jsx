import { useId, useState } from 'react';
import { ABOVE_ANSWERS, BELOW_ANSWERS, describeDemandRule, normalizeDemandRule } from '../../../../shared/confederation/demandRulePolicy.js';
import { saveDemandRules } from '../../api/demandRulesApi';
import { toRulePayload, validateRuleDraft } from '../../utils/demandRulesUi';
import { GameButton, useToast } from '../ui';

const capitalize = (text) => `${text[0].toUpperCase()}${text.slice(1)}`;

function AnswerSelect({ label, value, options, disabled, onChange }) {
  return (
    <label><span>{label}</span>
      <select value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)}>
        {Object.entries(options).map(([key, text]) => <option key={key} value={key}>{capitalize(text)}</option>)}
      </select>
    </label>
  );
}

function ScopeFields({ members, memberIds, disabled, onChange }) {
  const name = useId();
  const toggle = (id) => onChange(memberIds.includes(id) ? memberIds.filter((entry) => entry !== id) : [...memberIds, id]);
  return (
    <fieldset className="demand-rule-scope" disabled={disabled}>
      <legend>Važi za</legend>
      <label><input type="radio" name={name} checked={memberIds === null} onChange={() => onChange(null)} />Sve republike</label>
      <label><input type="radio" name={name} checked={memberIds !== null} onChange={() => onChange([])} />Izabrane republike</label>
      {memberIds === null ? null : (
        <div className="demand-rule-members">
          {members.map((member) => (
            <label key={member.id}><input type="checkbox" checked={memberIds.includes(Number(member.id))} onChange={() => toggle(Number(member.id))} />{member.name}</label>
          ))}
        </div>
      )}
    </fieldset>
  );
}

// Obrazac trajnog pravila (REQ-SW-1444): isti iz odluke i sa spiska pravila. Važi od sljedećih zahtjeva.
function DemandRuleForm({ simulationId, stateId, members, initial, onSaved, onCancel }) {
  const { notify } = useToast();
  const [draft, setDraft] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const change = (patch) => setDraft((current) => ({ ...current, ...patch }));
  const problem = validateRuleDraft(draft);
  const { rule } = normalizeDemandRule(draft);
  const save = async () => {
    setBusy(true);
    setError('');
    try {
      const record = await saveDemandRules(simulationId, stateId, toRulePayload(draft));
      notify({ tone: 'green', title: 'Trajno pravilo', message: 'Pravilo je sačuvano i važi od sljedećih zahtjeva.' });
      onSaved(record);
    } catch (saveError) {
      setError(saveError.message);
      setBusy(false);
    }
  };
  return (
    <section className="demand-rule-form" aria-label="Novo trajno pravilo">
      <h3>Ubuduće odgovaraj ovako</h3>
      <div className="demand-rule-fields">
        <label><span>Granica doprinosa (%)</span>
          <input type="number" min={0} max={100} step={1} value={draft.thresholdPercent} disabled={busy} onChange={(event) => change({ thresholdPercent: event.target.value })} />
        </label>
        <AnswerSelect label="Na granici i iznad" value={draft.above} options={ABOVE_ANSWERS} disabled={busy} onChange={(above) => change({ above })} />
        <AnswerSelect label="Ispod granice" value={draft.below} options={BELOW_ANSWERS} disabled={busy} onChange={(below) => change({ below })} />
      </div>
      <ScopeFields members={members} memberIds={draft.memberIds} disabled={busy} onChange={(memberIds) => change({ memberIds })} />
      <label className="demand-rule-guard">
        <input type="checkbox" checked={draft.asksWhenCold} disabled={busy} onChange={(event) => change({ asksWhenCold: event.target.checked })} />
        Pitaj me kad je odnos sa republikom ispod 0
      </label>
      <p className="ui-muted" role="status">{problem ?? describeDemandRule(rule)}</p>
      <p className="ui-muted">Zahtjev za pravima, nezavisnost, rat i mir uvijek stižu tebi.</p>
      {error ? <p className="negative" role="alert">{error}</p> : null}
      <div className="demand-rule-actions">
        <GameButton disabled={Boolean(problem)} busy={busy} busyLabel="Čuvanje pravila…" onClick={save}>Sačuvaj pravilo</GameButton>
        <GameButton variant="ghost" disabled={busy} onClick={onCancel}>Odustani</GameButton>
      </div>
    </section>
  );
}

export default DemandRuleForm;
