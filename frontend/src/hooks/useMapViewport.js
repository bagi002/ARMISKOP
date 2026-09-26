import { useCallback, useEffect, useRef, useState } from 'react';

const MIN_ZOOM_RATIO = 1 / 14;
const MAX_ZOOM_RATIO = 1.6;
const PAN_THRESHOLD_PX = 3;

function clampViewBox(next, base) {
  const width = Math.min(base.width * MAX_ZOOM_RATIO, Math.max(base.width * MIN_ZOOM_RATIO, next.width));
  const height = width * (base.height / base.width);
  const centerX = next.x + next.width / 2;
  const centerY = next.y + next.height / 2;
  const clampedX = Math.min(base.x + base.width, Math.max(base.x, centerX));
  const clampedY = Math.min(base.y + base.height, Math.max(base.y, centerY));
  return { x: clampedX - width / 2, y: clampedY - height / 2, width, height };
}

// Zum tockicem oko kursora, pomeranje prevlacenjem pozadine i "prikazi sve".
function useMapViewport(baseViewBox, fitKey) {
  const svgRef = useRef(null);
  const [svgElement, setSvgElement] = useState(null);
  const attachSvg = useCallback((element) => {
    svgRef.current = element;
    setSvgElement(element);
  }, []);
  const panRef = useRef(null);
  const [frameSize, setFrameSize] = useState(null);
  const [viewBox, setViewBox] = useState(baseViewBox);
  const baseRef = useRef(baseViewBox);
  baseRef.current = baseViewBox;

  useEffect(() => {
    if (baseViewBox) setViewBox(baseViewBox);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey]);

  const clientToSvg = useCallback((clientX, clientY) => {
    const svg = svgRef.current;
    const matrix = svg?.getScreenCTM();
    if (!matrix) return null;
    const point = svg.createSVGPoint();
    point.x = clientX;
    point.y = clientY;
    const result = point.matrixTransform(matrix.inverse());
    return { x: result.x, y: result.y };
  }, []);

  const zoomAt = useCallback((factor, center = null) => {
    setViewBox((current) => {
      if (!current || !baseRef.current) return current;
      const focus = center ?? { x: current.x + current.width / 2, y: current.y + current.height / 2 };
      const width = current.width * factor;
      const height = current.height * factor;
      return clampViewBox({
        x: focus.x - (focus.x - current.x) * factor,
        y: focus.y - (focus.y - current.y) * factor,
        width,
        height
      }, baseRef.current);
    });
  }, []);

  useEffect(() => {
    if (!svgElement || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(() => setFrameSize({ width: svgElement.clientWidth, height: svgElement.clientHeight }));
    observer.observe(svgElement);
    return () => observer.disconnect();
  }, [svgElement]);

  useEffect(() => {
    if (!svgElement) return undefined;
    const handleWheel = (event) => {
      event.preventDefault();
      zoomAt(event.deltaY > 0 ? 1.15 : 1 / 1.15, clientToSvg(event.clientX, event.clientY));
    };
    svgElement.addEventListener('wheel', handleWheel, { passive: false });
    return () => svgElement.removeEventListener('wheel', handleWheel);
  }, [zoomAt, clientToSvg, svgElement]);

  const startPan = useCallback((event) => {
    if (event.button !== 0) return;
    panRef.current = { startX: event.clientX, startY: event.clientY, origin: viewBox, moved: false };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  }, [viewBox]);

  const movePan = useCallback((event) => {
    const pan = panRef.current;
    const svg = svgRef.current;
    if (!pan || !svg || !pan.origin) return;
    const dx = event.clientX - pan.startX;
    const dy = event.clientY - pan.startY;
    if (!pan.moved && Math.hypot(dx, dy) < PAN_THRESHOLD_PX) return;
    pan.moved = true;
    const scale = pan.origin.width / svg.clientWidth;
    setViewBox(clampViewBox({ ...pan.origin, x: pan.origin.x - dx * scale, y: pan.origin.y - dy * scale }, baseRef.current));
  }, []);

  const endPan = useCallback(() => {
    const moved = Boolean(panRef.current?.moved);
    panRef.current = null;
    return moved;
  }, []);

  const currentViewBox = viewBox ?? baseViewBox;
  const unitsPerPixel = currentViewBox && frameSize?.width && frameSize?.height
    ? Math.max(currentViewBox.width / frameSize.width, currentViewBox.height / frameSize.height)
    : null;

  return {
    svgRef: attachSvg,
    viewBox: currentViewBox,
    unitsPerPixel,
    clientToSvg,
    zoomIn: () => zoomAt(1 / 1.3),
    zoomOut: () => zoomAt(1.3),
    fit: () => setViewBox(baseRef.current),
    panHandlers: { onPointerDown: startPan, onPointerMove: movePan },
    endPan,
    zoomRatio: viewBox && baseViewBox ? baseViewBox.width / viewBox.width : 1
  };
}

export default useMapViewport;
