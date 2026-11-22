import { buildMinistryTimeline } from '../../../utils/governmentCabinetUi';
import { Chip } from '../../ui';

// Istorija resora kao vremenska linija (REQ-SW-624; ranije REQ-SW-375): izmjene smjernica i rijesene odluke, najnovije prvo.
function MinistryTimeline({ changes, decisions, post }) {
  const entries = buildMinistryTimeline({ changes, decisions, post });
  if (!entries.length) return <p className="so-note">Resor jos nema istoriju: smjernice nisu mijenjane i nije bilo odluka.</p>;
  return (
    <ol className="gov-timeline">
      {entries.map((entry) => (
        <li key={entry.key} className={`tone-${entry.tone}`}>
          <span className="gov-timeline-turn">Potez {entry.turn}</span>
          <div className="gov-timeline-body">
            <span className="gov-timeline-head"><Chip tone={entry.tone}>{entry.tag}</Chip><strong>{entry.title}</strong></span>
            {entry.text ? <span>{entry.text}</span> : null}
            {entry.actor ? <small>{entry.actor}</small> : null}
          </div>
        </li>
      ))}
    </ol>
  );
}

export default MinistryTimeline;
