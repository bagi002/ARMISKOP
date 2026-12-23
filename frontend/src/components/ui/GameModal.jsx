import { useRef } from 'react';
import { createPortal } from 'react-dom';
import { useUiStyle } from '../../context/UiStyleContext';
import useDrawerFocus from '../../hooks/useDrawerFocus';
import useModalFocus from '../../hooks/useModalFocus';
import ExitMotion from './ExitMotion';

// Modal u stilu dosijea: zlatna linija gore, Esc i klik van zatvaraju, fokus ostaje unutra (REQ-SW-571).
// `subtitle` je red ispod naslova, `className` dodatna klasa (npr. sirina modala vojske, REQ-SW-588);
// bez `onClose` modal se ne zatvara. size="side" je bocni panel: backdrop ne gutuje klikove po stranici
// (REQ-SW-502, REQ-SW-624), zatvara se Esc / ESC dugmetom. Stil modula stiže kroz kontekst ili `uiStyle` (REQ-SW-1284).
function GameModal({ isOpen, eyebrow, title, subtitle, onClose, footer, size, tone, className = '', uiStyle, children }) {
  const moduleStyle = useUiStyle();
  const isSide = size === 'side';
  const modalRef = useModalFocus(isOpen && !isSide, onClose);
  const drawerRef = useDrawerFocus(isOpen && isSide, onClose);
  const backdropRef = useRef(null);
  if (!isOpen) return null;
  const classes = ['ui-modal', size === 'wide' || isSide ? `size-${size}` : '', tone === 'red' ? 'tone-red' : '', className].filter(Boolean).join(' ');

  return createPortal(
    <div
      ref={backdropRef}
      className={`ui-modal-backdrop${isSide ? ' is-side' : ''}`}
      data-ui-style={uiStyle ?? moduleStyle ?? undefined}
      onMouseDown={(event) => {
        if (isSide || event.target !== event.currentTarget) return;
        onClose?.();
      }}
    >
      <ExitMotion target={backdropRef} kind={isSide ? 'drawer' : 'window'} />
      <div ref={isSide ? drawerRef : modalRef} className={classes} role="dialog"
        aria-modal={isSide ? undefined : true} data-game-drawer={isSide ? "" : undefined} aria-label={title} tabIndex={-1}>
        <header className="ui-modal-head">
          <div>
            {eyebrow ? <span className="ui-eyebrow">{eyebrow}</span> : null}
            <h2 className="ui-title">{title}</h2>
            {subtitle ? <p className="ui-modal-subtitle">{subtitle}</p> : null}
          </div>
          {onClose ? <button type="button" className="ui-modal-close" onClick={onClose} aria-label="Zatvori">ESC</button> : null}
        </header>
        <div className="ui-modal-body">{children}</div>
        {footer ? <footer className="ui-modal-foot">{footer}</footer> : null}
      </div>
    </div>,
    document.body
  );
}

export default GameModal;
