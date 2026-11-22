import { useEffect, useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { GameButton } from '../ui';

const PAD = 8;

function measureRect(el) {
  if (!el) return null;
  const rect = el.getBoundingClientRect();
  return {
    top: Math.max(0, rect.top - PAD),
    left: Math.max(0, rect.left - PAD),
    width: rect.width + PAD * 2,
    height: rect.height + PAD * 2
  };
}

function placeCard(hole, placement, cardSize) {
  const vw = globalThis.innerWidth || 1200;
  const vh = globalThis.innerHeight || 800;
  const gap = 14;
  const width = cardSize?.width || 360;
  const height = cardSize?.height || 200;
  let top = 80;
  let left = Math.max(16, (vw - width) / 2);

  if (!hole) return { top, left };

  const prefer = placement || 'bottom';
  if (prefer === 'right') {
    top = hole.top;
    left = hole.left + hole.width + gap;
  } else if (prefer === 'left') {
    top = hole.top;
    left = hole.left - width - gap;
  } else if (prefer === 'top') {
    top = hole.top - height - gap;
    left = hole.left + hole.width / 2 - width / 2;
  } else {
    top = hole.top + hole.height + gap;
    left = hole.left + hole.width / 2 - width / 2;
  }

  left = Math.min(Math.max(16, left), vw - width - 16);
  top = Math.min(Math.max(16, top), vh - height - 16);
  return { top, left };
}

// Spotlight cutout + kartica koraka (REQ-SW-683).
function TutorialSpotlight({
  step,
  index,
  total,
  targetEl,
  targetReady,
  onNext,
  onBack,
  onSkip
}) {
  const [hole, setHole] = useState(null);
  const [cardPos, setCardPos] = useState({ top: 80, left: 40 });
  const [cardEl, setCardEl] = useState(null);

  useLayoutEffect(() => {
    if (!targetReady) {
      setHole(null);
      return undefined;
    }
    const update = () => setHole(measureRect(targetEl));
    update();
    globalThis.addEventListener('resize', update);
    globalThis.addEventListener('scroll', update, true);
    return () => {
      globalThis.removeEventListener('resize', update);
      globalThis.removeEventListener('scroll', update, true);
    };
  }, [targetEl, targetReady]);

  useLayoutEffect(() => {
    const size = cardEl ? { width: cardEl.offsetWidth, height: cardEl.offsetHeight } : null;
    setCardPos(placeCard(hole, step?.placement, size));
  }, [cardEl, hole, step?.placement]);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onSkip();
      }
    };
    globalThis.addEventListener('keydown', onKey, true);
    return () => globalThis.removeEventListener('keydown', onKey, true);
  }, [onSkip]);

  if (!step) return null;

  const holeStyle = hole
    ? { top: hole.top, left: hole.left, width: hole.width, height: hole.height }
    : { top: '40%', left: '50%', width: 0, height: 0 };

  return createPortal(
    <div className="tutorial-root" role="dialog" aria-modal="true" aria-label="Tutorijal">
      <div className={`tutorial-dim${hole ? '' : ' is-waiting'}`} aria-hidden="true" />
      <div className={`tutorial-hole${hole ? ' is-visible' : ''}`} style={holeStyle} aria-hidden="true" />

      <div
        ref={setCardEl}
        className="tutorial-card"
        style={{ top: cardPos.top, left: cardPos.left }}
      >
        <span className="ui-eyebrow">Tutorijal · {index + 1} / {total}</span>
        <h2 className="tutorial-card-title">{step.title}</h2>
        <p className="tutorial-card-body">{step.body}</p>
        <div className="tutorial-card-actions">
          <GameButton variant="ghost" size="small" onClick={onSkip}>Preskoci</GameButton>
          <div className="tutorial-card-nav">
            <GameButton variant="ghost" size="small" onClick={onBack} disabled={index <= 0}>Nazad</GameButton>
            <GameButton variant="primary" size="small" onClick={onNext}>
              {index >= total - 1 ? 'Zavrsi' : 'Dalje'}
            </GameButton>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

export default TutorialSpotlight;
