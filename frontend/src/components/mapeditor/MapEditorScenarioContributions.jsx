// Doprinosi članica jedne konfederacije (REQ-SW-607); `index` je redni broj države u nacrtu.
function MapEditorScenarioContributions({ draft, state, index, title = state.name }) {
  const update = (memberIndex, value) => {
    const memberStates = (state.memberStates ?? []).map((member, position) => (
      position === memberIndex ? { ...member, contributionPercent: value } : member
    ));
    draft.changeState(index, 'memberStates', memberStates);
  };
  return (
    <article className="me-scenario-card">
      <h3>{title}</h3>
      <div className="me-scenario-kf-grid">
        {(state.memberStates ?? []).map((member, memberIndex) => (String(member.name ?? '').trim() ? (
          <label key={`${member.name}-${memberIndex}`} className="me-field">
            {member.name}
            <input type="number" min="0" max="100" step="1" value={member.contributionPercent ?? ''}
              onChange={(event) => update(memberIndex, event.target.value)} />
          </label>
        ) : null))}
      </div>
    </article>
  );
}

export default MapEditorScenarioContributions;
