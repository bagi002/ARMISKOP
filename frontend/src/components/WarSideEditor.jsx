function WarSideEditor({
  side,
  tag = `Strana ${side}`,
  name,
  selectedParticipantIds,
  blockedParticipantIds,
  participantOptions,
  isBusy,
  onNameChange,
  onParticipantsChange
}) {
  const selectedIds = new Set(selectedParticipantIds.map(Number));
  const blockedIds = new Set(blockedParticipantIds.map(Number));
  const selectedParticipants = selectedParticipantIds
    .map((stateId) => participantOptions.find((option) => option.id === Number(stateId)))
    .filter(Boolean);
  const availableParticipants = participantOptions.filter(
    (option) => !selectedIds.has(option.id) && !blockedIds.has(option.id)
  );

  const addParticipant = (event) => {
    const stateId = Number(event.target.value);

    if (stateId > 0 && !selectedIds.has(stateId) && !blockedIds.has(stateId)) {
      onParticipantsChange([...selectedParticipantIds, stateId]);
    }
  };

  return (
    <fieldset className={`war-side-editor side-${side.toLowerCase()}`}>
      <legend>
        <span className="war-side-tag">{tag}</span>
        <span className="war-side-count">{selectedParticipants.length} učesnika</span>
      </legend>

      {onNameChange ? (
        <label>
          Naziv strane
          <input
            type="text"
            value={name}
            onChange={(event) => onNameChange(event.target.value)}
            maxLength={80}
            disabled={isBusy}
            required
          />
        </label>
      ) : (
        <p className="war-side-static-name">{name}</p>
      )}

      <label>
        Dodaj aktera
        <select value="" onChange={addParticipant} disabled={isBusy || availableParticipants.length === 0}>
          <option value="">
            {availableParticipants.length ? 'Izaberi državu ili konfederaciju' : 'Nema dostupnih aktera'}
          </option>
          {availableParticipants.map((participant) => (
            <option key={participant.id} value={participant.id}>
              {participant.name}
              {participant.participantType === 'confederation' ? ' (Konfederacija)' : ''}
            </option>
          ))}
        </select>
      </label>

      <div className="war-side-participants" aria-live="polite">
        {selectedParticipants.length === 0 ? <p className="ui-muted">Nijedan akter nije dodat.</p> : null}
        {selectedParticipants.map((participant) => (
          <span
            key={participant.id}
            className={`war-participant-tag ${participant.participantType === 'confederation' ? 'confederation' : ''}`}
          >
            <span>
              {participant.name}
              {participant.participantType === 'confederation' ? ' - Konfederacija' : ''}
            </span>
            <button
              type="button"
              aria-label={`Ukloni ${participant.name}`}
              onClick={() =>
                onParticipantsChange(selectedParticipantIds.filter((stateId) => Number(stateId) !== participant.id))
              }
              disabled={isBusy}
            >
              &times;
            </button>
          </span>
        ))}
      </div>
    </fieldset>
  );
}

export default WarSideEditor;
