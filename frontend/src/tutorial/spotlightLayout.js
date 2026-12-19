// Geometrija spotlight-a tutorijala (REQ-SW-683): otvor oko cilja i položaj kartice unutar ekrana.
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

export { measureRect, placeCard, sameRect };
