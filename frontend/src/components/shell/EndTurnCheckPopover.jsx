import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { requestOpenDecision, requestOpenDispatch } from '../../utils/dispatchUi';
import { requestOpenInboundMail } from '../../utils/inboundMailUi';
import { GameButton } from '../ui';

function ResolveAction({ item, onOpenInbox, onDone }) {
  if (item.to) {
    return <Link className="ui-button size-small" to={item.to} onClick={onDone}>Riješi</Link>;
  }
  const open = () => {
    onDone();
    if (item.action?.type === 'inbox') onOpenInbox?.(item.action.id);
    else if (item.action?.type === 'inbound-mail') requestOpenInboundMail(item.action.id ?? null);
    else if (item.action?.id) requestOpenDecision(item.action.id, { isQueue: Boolean(item.action.isQueue) });
    else requestOpenDispatch();
  };
  return <GameButton size="small" variant="secondary" onClick={open}>Riješi</GameButton>;
}

// Mala ploča uz dugme za kraj poteza kad bar jedna stavka ističe u ovom potezu (REQ-SW-1394, #901).
function EndTurnCheckPopover({ items, total, extraCount, confirmLabel, onConfirm, onClose, onOpenInbox }) {
  const panelRef = useRef(null);

  useEffect(() => {
    panelRef.current?.focus?.();
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    };
    globalThis.addEventListener('keydown', onKeyDown, true);
    return () => globalThis.removeEventListener('keydown', onKeyDown, true);
  }, [onClose]);

  return (
    <div
      ref={panelRef}
      className="gs-popover gs-turn-check"
      role="dialog"
      aria-label="Stavke koje ističu u ovom potezu"
      tabIndex={-1}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') event.stopPropagation();
      }}
    >
      <p className="gs-popover-title">Ističe u ovom potezu ({total})</p>
      <ul className="gs-turn-check-list">
        {items.map((item) => (
          <li key={item.key} className="gs-turn-check-item">
            <div className="gs-turn-check-copy">
              <strong>{item.title}</strong>
              <span>
                {[item.states?.map((state) => state.name).join(', '), item.detail].filter(Boolean).join(' · ')}
              </span>
            </div>
            <ResolveAction item={item} onOpenInbox={onOpenInbox} onDone={onClose} />
          </li>
        ))}
      </ul>
      {extraCount > 0 ? <p className="gs-turn-check-more">Još {extraCount} stavki ističe u ovom potezu.</p> : null}
      <div className="gs-turn-check-actions">
        <GameButton size="small" variant="ghost" onClick={onClose}>Odustani</GameButton>
        <GameButton size="small" variant="primary" onClick={onConfirm}>{confirmLabel}</GameButton>
      </div>
    </div>
  );
}

export default EndTurnCheckPopover;
