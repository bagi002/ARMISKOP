import { useState } from 'react';
import { GameButton, GameModal } from './ui';

// Jedan meni akcija u kitu: ne sijeku ga tabela ni povrsina dijagrama sa skrolom.
function ArmyActionMenu({ label = 'Akcije', title = label, items, className = '', disabled = false }) {
  const [open, setOpen] = useState(false);
  return <span className="army-action-menu-host" onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()}>
    <GameButton variant="ghost" size="small" className={className} disabled={disabled} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
      {label} <span aria-hidden="true">▾</span>
    </GameButton>
    <GameModal isOpen={open} eyebrow="Vojska" title={title} onClose={() => setOpen(false)}>
      <div className="army-action-list">
        {items.filter(Boolean).map((item) => <button key={item.key} type="button"
          className={`army-action-menu-item ${item.tone ?? ''}`} disabled={disabled || Boolean(item.disabledReason)}
          title={item.disabledReason || item.title} onClick={() => { setOpen(false); item.onClick(); }}>
          <span className="army-action-menu-icon" aria-hidden="true">{item.icon ?? '•'}</span>
          <span className="army-action-menu-text"><strong>{item.label}</strong>
            {item.disabledReason || item.description ? <small>{item.disabledReason || item.description}</small> : null}
          </span>
        </button>)}
      </div>
    </GameModal>
  </span>;
}

export default ArmyActionMenu;
