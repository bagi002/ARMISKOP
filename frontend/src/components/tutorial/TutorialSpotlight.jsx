import { useEffect, useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { GameButton } from '../ui';
import useShortcutMode from '../../hooks/useShortcutMode';
import useSpotlightHole from '../../hooks/useSpotlightHole';
import { placeCard } from '../../tutorial/spotlightLayout';
import { tutorialUnavailableMessage } from '../../tutorial/tutorialPresentation';
import { resolveStepBody } from '../../tutorial/tutorialCopy';

const FOCUSABLE = 'button:not([disabled]), a[href]';

function restoreFocus(opener) {
  const target = opener?.isConnected && opener !== document.body ? opener : document.getElementById('gs-content');
  target?.focus?.({ preventScroll: true });
}

// Spotlight cutout + kartica koraka (REQ-SW-683). Kartica dobija fokus na "Dalje" pri svakom koraku, Tab ostaje u
// kartici, a po zatvaranju fokus se vraća na raniji element; tekst prati izbor prečica (REQ-SW-1090).
function TutorialSpotlight({
  uiStyle,
  isScreenHelp = false,
  step,
  index,
  total,
  targetEl,
  targetReady,
  targetMissing,
  onNext,
  onBack,
  onSkip
}) {
  const hole = useSpotlightHole(targetEl, targetReady);
  const shortcutMode = useShortcutMode();
  const [cardPos, setCardPos] = useState({ top: 80, left: 40 });
  const [cardEl, setCardEl] = useState(null);

  useLayoutEffect(() => {
    const place = () => {
      const size = cardEl ? { width: cardEl.offsetWidth, height: cardEl.offsetHeight } : null;
      setCardPos(placeCard(hole, step?.placement, size));
    };
    place();
    const observer = cardEl && typeof ResizeObserver === 'function' ? new ResizeObserver(place) : null;
    observer?.observe(cardEl);
    globalThis.addEventListener('resize', place);
    return () => {
      observer?.disconnect();
      globalThis.removeEventListener('resize', place);
    };
  }, [cardEl, hole, step?.placement, step?.id, targetMissing]);

  useEffect(() => {
    const opener = document.activeElement;
    return () => restoreFocus(opener);
  }, []);

  useEffect(() => {
    cardEl?.querySelector('[data-tutorial-next]')?.focus({ preventScroll: true });
  }, [cardEl, step?.id]);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape' && !event.repeat && !event.defaultPrevented) {
        event.preventDefault();
        event.stopPropagation();
        onSkip();
        return;
      }
      if (event.key !== 'Tab' || !cardEl) return;
      const items = Array.from(cardEl.querySelectorAll(FOCUSABLE));
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const inside = cardEl.contains(document.activeElement);
      if (!inside || (event.shiftKey && document.activeElement === first) || (!event.shiftKey && document.activeElement === last)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    };
    globalThis.addEventListener('keydown', onKey, true);
    return () => globalThis.removeEventListener('keydown', onKey, true);
  }, [cardEl, onSkip]);

  if (!step) return null;

  const holeStyle = hole
    ? { top: hole.top, left: hole.left, width: hole.width, height: hole.height }
    : { top: '40%', left: '50%', width: 0, height: 0 };
  const isLast = index >= total - 1;

  return createPortal(
    <div className="tutorial-root" role="dialog" aria-modal="true" aria-labelledby="tutorial-card-title" aria-describedby="tutorial-card-body"
      data-tutorial-layer="" data-ui-style={uiStyle ?? undefined}>
      <div className={`tutorial-dim${hole ? '' : ' is-waiting'}`} aria-hidden="true" />
      <div className={`tutorial-hole${hole ? ' is-visible' : ''}`} style={holeStyle} aria-hidden="true" />

      <div ref={setCardEl} className="tutorial-card" style={{ top: cardPos.top, left: cardPos.left }}>
        <span className="ui-eyebrow">{isScreenHelp ? 'O ovom ekranu' : 'Tutorijal'}{total > 1 ? ` · ${index + 1} / ${total}` : ''}</span>
        <h2 id="tutorial-card-title" className="tutorial-card-title">{step.title}</h2>
        <div id="tutorial-card-body" className="tutorial-card-body" aria-live="polite">
          <p>{resolveStepBody(step, { shortcutMode })}</p>
          {targetMissing ? <p className="tutorial-target-note">{tutorialUnavailableMessage(step)}</p> : null}
        </div>
        <div className="tutorial-card-actions">
          <GameButton variant="ghost" size="small" onClick={onSkip} shortcut="Esc">{isScreenHelp ? 'Zatvori' : 'Preskoči'}</GameButton>
          <div className="tutorial-card-nav">
            {total > 1 ? <GameButton variant="ghost" size="small" onClick={onBack} disabled={index <= 0}>Nazad</GameButton> : null}
            <GameButton data-tutorial-next="" variant="primary" size="small" onClick={onNext}>
              {!isLast ? 'Dalje' : isScreenHelp ? 'Razumijem' : 'Završi'}
            </GameButton>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

export default TutorialSpotlight;
