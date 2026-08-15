function PeaceParticipantPicker({ legend, participants, selectedIds, onToggle, isBusy, sideLabels }) {
  return (
    <fieldset className="peace-fieldset">
      <legend>{legend}</legend>
      <div className="peace-participant-grid">
        {participants.map((participant) => (
          <label
            key={participant.id}
            className={`peace-participant-option side-${participant.side.toLowerCase()} ${
              selectedIds.includes(participant.id) ? 'selected' : ''
            }`}
          >
            <input
              type="checkbox"
              checked={selectedIds.includes(participant.id)}
              onChange={() => onToggle(participant.id)}
              disabled={isBusy}
            />
            <span>
              <strong>{participant.stateName}</strong>
              <span className="peace-participant-side">{sideLabels[participant.side]}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export default PeaceParticipantPicker;
