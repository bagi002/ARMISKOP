import { CUSTOM_STYLE, prioritizeIndustryGoals } from '../../../utils/governmentEngine';

function thresholdStep(meta) {
  const span = meta.max - meta.min;
  if (span >= 100000) return 1000;
  if (span >= 1000) return 10;
  return 1;
}

function ThresholdField({ meta, value, disabled, onChange }) {
  const step = thresholdStep(meta);
  return (
    <label className="dir-threshold">
      <span>{meta.label}</span>
      <input type="range" className="dir-range" min={meta.min} max={meta.max} step={step} value={value} disabled={disabled}
        onChange={(event) => onChange(Number(event.target.value))} />
      <input type="number" min={meta.min} max={meta.max} step={step} value={value} disabled={disabled}
        onChange={(event) => onChange(Number(event.target.value))} />
    </label>
  );
}

// Ciljevi: ukljuceni redom prioriteta (kartice sa opisom i pragom), iskljuceni ispod kao "dodaj".
function DirectiveGoalsTab({ ministry, policy, goals, canEdit, onChange }) {
  const enabled = goals.filter((goal) => goal.enabled);
  const active = ministry === 'industry' ? prioritizeIndustryGoals(enabled) : enabled;
  const keepFirst = ministry === 'industry' && active[0]?.key === 'keep_level';
  const inactive = goals.filter((goal) => !goal.enabled);
  const commit = (nextActive, nextInactive) => onChange({
    style: CUSTOM_STYLE,
    goals: [...nextActive.map((goal) => ({ ...goal, enabled: true })), ...nextInactive.map((goal) => ({ ...goal, enabled: false }))]
  });
  const move = (index, delta) => {
    const next = [...active];
    [next[index], next[index + delta]] = [next[index + delta], next[index]];
    commit(next, inactive);
  };
  const patch = (key, change) => commit(active.map((goal) => (goal.key === key ? { ...goal, ...change } : goal)), inactive);

  return (
    <div className="dir-tab-body">
      <p className="dir-hint">{keepFirst
        ? 'Čuvanje nivoa je prvo. Za ostale ciljeve ministar koristi preostali novac prikazanim redom.'
        : 'Ministar ide redom: prvo cilj 1 dok ima novca, pa cilj 2 i tako dalje.'}</p>
      {active.length === 0 ? <p className="gov-note">Nijedan cilj nije uključen: ministar neće ništa trošiti.</p> : null}
      <ol className="dir-goals">
        {active.map((goal, index) => {
          const meta = policy.findGoal(goal.key);
          return (
            <li key={goal.key} className="dir-goal">
              <div className="dir-goal-head">
                <span className="dir-goal-rank">{index + 1}</span>
                <strong>{meta.label}</strong>
                {canEdit ? (
                  <span className="dir-goal-actions">
                    <button type="button" disabled={index === 0 || (keepFirst && index === 1)} title="Važniji" onClick={() => move(index, -1)}>▲</button>
                    <button type="button" disabled={index === active.length - 1 || (keepFirst && index === 0)} title="Manje važan" onClick={() => move(index, 1)}>▼</button>
                    <button type="button" className="remove" title="Isključi cilj"
                      onClick={() => commit(active.filter((entry) => entry.key !== goal.key), [...inactive, goal])}>✕</button>
                  </span>
                ) : null}
              </div>
              <p>{meta.description}</p>
              {meta.threshold ? (
                <ThresholdField meta={meta.threshold} value={goal.threshold ?? meta.threshold.value} disabled={!canEdit}
                  onChange={(threshold) => patch(goal.key, { threshold })} />
              ) : null}
            </li>
          );
        })}
      </ol>
      {inactive.length > 0 ? (
        <div className="dir-goal-pool">
          <span className="dir-field-label">Ne radi (klikni da dodaš)</span>
          {inactive.map((goal) => {
            const meta = policy.findGoal(goal.key);
            return (
              <button key={goal.key} type="button" disabled={!canEdit} onClick={() => commit([...active, goal], inactive.filter((entry) => entry.key !== goal.key))}>
                <strong>+ {meta.label}</strong>
                <small>{meta.description}</small>
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

export default DirectiveGoalsTab;
