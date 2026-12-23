import { useState } from 'react';
import ArmyActionList from './ArmyActionList';
import { GameButton, GameModal } from './ui';

// Jedan meni akcija u kitu: ne sijeku ga tabela ni povrsina dijagrama sa skrolom.
function ArmyActionMenu({ label = 'Akcije', title = label, items, className = '', disabled = false }) {
  const [open, setOpen] = useState(false);
  return <span className="army-action-menu-host" onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()}>
    <GameButton variant="ghost" size="small" className={className} disabled={disabled} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
      {label} <span aria-hidden="true">▾</span>
    </GameButton>
    <GameModal isOpen={open} eyebrow="Vojska" title={title} onClose={() => setOpen(false)}>
      <ArmyActionList items={items} disabled={disabled} onPick={() => setOpen(false)} />
    </GameModal>
  </span>;
}

export default ArmyActionMenu;
