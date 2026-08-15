import { formatWarDate } from '../utils/simulationWarsUi';

const eventToneByType = {
  war_started: 'start',
  participant_joined: 'join',
  participant_exited: 'exit',
  battle_started: 'battle',
  battle_completed: 'battle-end',
  peace_agreement: 'peace',
  war_completed: 'end'
};

function WarTimelinePanel({ timeline }) {
  if (timeline.length === 0) {
    return (
      <div className="wars-empty-state">
        <strong>Hronologija je prazna.</strong>
        <span>Dogadjaji se beleze od pocetka rata.</span>
      </div>
    );
  }

  return (
    <ol className="war-timeline">
      {timeline.map((event, index) => (
        <li key={`${event.type}-${event.turnNumber}-${index}`} className={`war-timeline-item tone-${eventToneByType[event.type] ?? 'neutral'}`}>
          <div className="war-timeline-marker" aria-hidden="true" />
          <div className="war-timeline-body">
            <div className="war-timeline-head">
              <strong>{event.title}</strong>
              <span className="war-timeline-date">
                {formatWarDate(event.year, event.month)} - potez {event.turnNumber}
              </span>
            </div>
            {event.detail ? <p>{event.detail}</p> : null}
          </div>
        </li>
      ))}
    </ol>
  );
}

export default WarTimelinePanel;
