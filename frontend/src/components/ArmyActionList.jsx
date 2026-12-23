import { Link } from 'react-router-dom';

// Spisak radnji sa opisom ili razlogom zabrane (REQ-SW-483): u prozoru menija „Još“ i u ploči Rasporeda (REQ-SW-1417).
function ArmyActionList({ items, disabled = false, onPick, label }) {
  return (
    <div className="army-action-list" role={label ? 'group' : undefined} aria-label={label}>
      {items.filter(Boolean).map((item) => {
        const className = `army-action-menu-item ${item.tone ?? ''}`;
        const content = (
          <>
            <span className="army-action-menu-icon" aria-hidden="true">{item.icon ?? '•'}</span>
            <span className="army-action-menu-text"><strong>{item.label}</strong>
              {item.disabledReason || item.description ? <small>{item.disabledReason || item.description}</small> : null}
            </span>
          </>
        );
        if (item.to) return <Link key={item.key} to={item.to} className={className} title={item.title}>{content}</Link>;
        return (
          <button key={item.key} type="button" className={className} disabled={disabled || Boolean(item.disabledReason)} title={item.disabledReason || item.title}
            onClick={() => { onPick?.(); item.onClick(); }}>{content}</button>
        );
      })}
    </div>
  );
}

export default ArmyActionList;
