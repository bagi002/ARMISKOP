import { useEffect, useState } from 'react';
import { BATTLE_RULE_LIMITS } from '../../../shared/movement/battleRules.js';
import { fetchBattleRules, updateBattleRules } from '../api/simulationBattleRulesApi';
import { useMultiplayer } from '../context/MultiplayerContext';
import { ErrorState, GameButton, GamePanel, LockedAction } from './ui';
import { formatRuleValue, toRuleDraft, toRulePayload } from '../utils/battleRulesUi';

// Pravila bitaka po simulaciji (REQ-SW-358, REQ-SW-629): rastojanje susreta, radijusi, pragovi poraza, povlacenje,
// gubici proboja i bonus garnizona. Mijenja ih samo GM (REQ-SW-573).
function BattleRulesPanel({ simulationId }) {
  const { canUseGmTools } = useMultiplayer();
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

  if (!rules) return message ? <ErrorState message={message} /> : null;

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
    <GamePanel chamfered={false} className="battle-rules-panel" title="Pravila bitaka">
      <div className="battle-rules-toolbar">
        {canUseGmTools && !draft ? <GameButton size="small" onClick={() => setDraft(toRuleDraft(rules))}>Izmijeni</GameButton> : null}
        {canUseGmTools ? null : <LockedAction>Izmijeni</LockedAction>}
      </div>
      <form className="war-kit-form" onSubmit={save}>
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
          <div className="ui-modal-actions">
            <GameButton variant="primary" size="small" type="submit" disabled={isSaving}>Sacuvaj pravila</GameButton>
            <GameButton variant="ghost" size="small" disabled={isSaving} onClick={() => setDraft(null)}>Odustani</GameButton>
          </div>
        ) : null}
      </form>
      {message ? <p className="so-note is-error" role="alert">{message}</p> : null}
    </GamePanel>
  );
}

export default BattleRulesPanel;
