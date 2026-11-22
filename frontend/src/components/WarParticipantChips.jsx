function WarParticipantChips({ participants, emptyLabel = 'Nema aktivnih ucesnika.' }) {
  if (participants.length === 0) {
    return <p className="ui-muted war-participants-empty">{emptyLabel}</p>;
  }

  return (
    <div className="war-participant-chips">
      {participants.map((participant) => (
        <span
          key={participant.id}
          className={`war-participant-chip ${participant.participantType === 'confederation' ? 'confederation' : ''} ${
            participant.status === 'exited' ? 'exited' : ''
          }`}
          title={participant.status === 'exited' ? participant.exitReasonLabel ?? 'Izasao iz rata' : undefined}
        >
          {participant.stateColor ? <span className="map-legend-swatch" style={{ background: participant.stateColor }} aria-hidden="true" /> : null}
          {participant.stateName}
          {participant.status === 'exited' ? <span className="war-chip-mark">izasao</span> : null}
        </span>
      ))}
    </div>
  );
}

export default WarParticipantChips;
