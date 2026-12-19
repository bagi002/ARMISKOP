import { useState } from 'react';
import { KIN_REQUEST_LABELS, outlookTone, requestBlocker, requestChoices, resolveOutlook } from '../../utils/kinRequestUi';
import { Chip, GameButton } from '../ui';

function ChoiceOptions({ choices }) {
  const option = (entry) => <option key={entry.id} value={entry.id}>{entry.label}</option>;
  const groups = [...new Set(choices.map((entry) => entry.group).filter(Boolean))];
  if (!groups.length) return choices.map(option);
  return groups.map((group) => {
    const members = choices.filter((entry) => entry.group === group);
    return <optgroup key={group} label={`${group} (${members.length})`}>{members.map(option)}</optgroup>;
  });
}

// Jedna akcija zahtjeva: cilj (ako treba), procjena odluke i dugme (REQ-SW-914, REQ-SW-933).
function KinRequestAction({ action, option, thirdStates, busy, onRequest }) {
  const choices = requestChoices(action, option, thirdStates);
  const [picked, setPicked] = useState(null);
  const choice = choices.find((entry) => entry.id === picked) ?? choices[0] ?? null;
  const blocker = requestBlocker(option, action, choice) ?? (action.pick && !choice ? 'Nema izbora.' : null);
  const outlook = blocker ? null : (action.pick ? choice.outlook : resolveOutlook(option, action.kind));
  const send = () => {
    const kind = choice?.kind ?? action.kind;
    onRequest(option, { ...action, label: KIN_REQUEST_LABELS[kind] }, { movementStateId: option.movementStateId, kind, ...choice?.body }, choice?.label ?? '');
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
            <span>{action.pick === 'war' ? 'Rat ili država' : 'Država'}</span>
            <select value={choice?.id ?? ''} disabled={busy} onChange={(event) => setPicked(event.target.value)}>
              <ChoiceOptions choices={choices} />
            </select>
          </label>
        ) : <span />}
        <GameButton size="small" variant={action.kind === 'uprising' || action.kind === 'war' ? 'danger' : 'secondary'}
          disabled={busy || Boolean(blocker)} title={blocker ?? undefined} onClick={send}>
          Zatraži
        </GameButton>
      </div>
      {outlook?.reason ? <p className="ui-muted">{outlook.reason}</p> : null}
      {blocker ? <p className="ui-muted">{blocker}</p> : null}
    </article>
  );
}

export default KinRequestAction;
