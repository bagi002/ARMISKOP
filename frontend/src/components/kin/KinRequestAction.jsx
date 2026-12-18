import { useState } from 'react';
import { outlookTone, requestBlocker, resolveOutlook } from '../../utils/kinRequestUi';
import { Chip, GameButton } from '../ui';

function choicesFor(action, option, thirdStates) {
  if (action.pick === 'uprising') return option.uprisingTargets.map((target) => ({ id: target.stateId, label: `${target.name} (${target.cities} grad.)` }));
  if (action.pick === 'war') return option.wars.map((war) => ({ id: war.warId, label: war.name }));
  if (action.pick === 'state') return thirdStates.map((state) => ({ id: state.stateId, label: state.name }));
  return [];
}

// Jedna akcija zahtjeva: cilj (ako treba), procjena odluke i dugme (REQ-SW-914).
function KinRequestAction({ action, option, thirdStates, busy, onRequest }) {
  const choices = choicesFor(action, option, thirdStates);
  const [picked, setPicked] = useState(null);
  const choice = choices.some((entry) => entry.id === picked) ? picked : (choices[0]?.id ?? null);
  const blocker = requestBlocker(option, action) ?? (action.pick && choice === null ? 'Nema izbora.' : null);
  const outlook = blocker ? null : resolveOutlook(option, action.kind, choice);
  const send = () => {
    const body = { movementStateId: option.movementStateId, kind: action.kind };
    if (action.pick === 'war') body.warId = choice;
    else if (action.pick) body.targetStateId = choice;
    onRequest(option, action, body, choices.find((entry) => entry.id === choice)?.label ?? '');
  };

  return (
    <article className="kin-movement kin-request">
      <header>
        <strong>{action.label}</strong>
        <Chip>{action.area} politika</Chip>
        {outlook ? <Chip tone={outlookTone(outlook)}>{outlook.label}</Chip> : null}
      </header>
      <p className="ui-muted">{action.hint}</p>
      <div className="kin-row">
        {action.pick && choices.length ? (
          <label className="kin-field">
            <span>{action.pick === 'war' ? 'Rat' : 'Drzava'}</span>
            <select value={choice ?? ''} disabled={busy} onChange={(event) => setPicked(Number(event.target.value))}>
              {choices.map((entry) => <option key={entry.id} value={entry.id}>{entry.label}</option>)}
            </select>
          </label>
        ) : <span />}
        <GameButton size="small" variant={action.kind === 'uprising' || action.kind === 'join_war' ? 'danger' : 'secondary'}
          disabled={busy || Boolean(blocker)} title={blocker ?? undefined} onClick={send}>
          Zatrazi
        </GameButton>
      </div>
      {blocker ? <p className="ui-muted">{blocker}</p> : null}
    </article>
  );
}

export default KinRequestAction;
