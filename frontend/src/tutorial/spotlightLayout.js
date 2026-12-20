// Geometrija spotlight-a tutorijala (REQ-SW-683): otvor oko cilja i položaj kartice unutar ekrana.
const PAD = 8;

function measureRect(el) {
  if (!el?.getBoundingClientRect || el.isConnected === false) return null;
  const rect = el.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;
  return {
    top: Math.max(0, rect.top - PAD),
    left: Math.max(0, rect.left - PAD),
    width: rect.width + PAD * 2,
    height: rect.height + PAD * 2
  };
}

function sameRect(a, b) {
  if (!a || !b) return a === b;
  return Math.round(a.top) === Math.round(b.top) && Math.round(a.left) === Math.round(b.left)
    && Math.round(a.width) === Math.round(b.width) && Math.round(a.height) === Math.round(b.height);
}

function placeCard(hole, placement, cardSize, viewport = { width: globalThis.innerWidth || 1200, height: globalThis.innerHeight || 800 }) {
  const vw = viewport.width;
  const vh = viewport.height;
  const gap = 14;
  const width = cardSize?.width || 360;
  const height = cardSize?.height || 200;
  const fit = ({ top, left }) => ({
    top: Math.max(16, Math.min(top, vh - height - 16)),
    left: Math.max(16, Math.min(left, vw - width - 16))
  });

  if (!hole) return fit({ top: 80, left: (vw - width) / 2 });

  const center = hole.left + (hole.width - width) / 2;
  const positions = {
    right: { top: hole.top, left: hole.left + hole.width + gap },
    left: { top: hole.top, left: hole.left - width - gap },
    top: { top: hole.top - height - gap, left: center },
    bottom: { top: hole.top + hole.height + gap, left: center }
  };
  const prefer = positions[placement] ?? positions.bottom;
  const candidates = [prefer, positions.bottom, positions.top, positions.right, positions.left].map(fit);
  return candidates.find(({ top, left }) =>
    top + height <= hole.top || top >= hole.top + hole.height || left + width <= hole.left || left >= hole.left + hole.width
  ) ?? fit(prefer);
}

export { measureRect, placeCard, sameRect };
