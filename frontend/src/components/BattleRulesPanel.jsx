import { useEffect, useState } from 'react';
import { BATTLE_RULE_LIMITS } from '../../../shared/movement/battleRules.js';
import { fetchBattleRules, updateBattleRules } from '../api/simulationBattleRulesApi';
import { useMultiplayer } from '../context/MultiplayerContext';
import { formatRuleValue, toRuleDraft, toRulePayload } from '../utils/battleRulesUi';

// Pravila bitaka po simulaciji (REQ-SW-358): rastojanje susreta, radijusi, pragovi poraza, povlacenje,
// gubici proboja i bonus garnizona. U multiplayeru su samo za citanje.
function BattleRulesPanel({ simulationId }) {
  const { isMultiplayer } = useMultiplayer();
  const [rules, setRules] = useState(null);
  const [draft, setDraft] = useState(null);
  const [message, setMessage] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    let isActive = true;
    fetchBattleRules(simulationId)
      .then((response) => isActive && setRules(response.rules))
      .catch((error) => isActive && setMessage(error.message));
    return () => {
      isActive = false;
    };
  }, [simulationId]);

  if (!rules) return message ? <p className="form-message error">{message}</p> : null;

  const save = async (event) => {
    event.preventDefault();
    setIsSaving(true);
    setMessage('');
    try {
      const response = await updateBattleRules(simulationId, toRulePayload(draft));
      setRules(response.rules);
      setDraft(null);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section className="panel-card battle-rules-panel">
      <header>
        <h2>Pravila bitaka</h2>
        {!isMultiplayer && !draft ? <button type="button" className="button secondary small" onClick={() => setDraft(toRuleDraft(rules))}>Izmijeni</button> : null}
      </header>
      <form onSubmit={save}>
        <dl className="battle-rules-grid">
          {Object.entries(BATTLE_RULE_LIMITS).map(([key, limit]) => (
            <div key={key}>
              <dt>{limit.label}</dt>
              <dd>
                {draft ? (
                  <input type="number" min={limit.min} max={limit.max} step={limit.step} value={draft[key]}
                    onChange={(event) => setDraft({ ...draft, [key]: event.target.value })} />
                ) : formatRuleValue(key, rules[key])}
              </dd>
            </div>
          ))}
        </dl>
        {draft ? (
          <div className="battle-rules-actions">
            <button type="submit" className="button primary small" disabled={isSaving}>Sacuvaj pravila</button>
            <button type="button" className="button ghost small" disabled={isSaving} onClick={() => setDraft(null)}>Odustani</button>
          </div>
        ) : null}
      </form>
      {message ? <p className="form-message error">{message}</p> : null}
    </section>
  );
}

export default BattleRulesPanel;
