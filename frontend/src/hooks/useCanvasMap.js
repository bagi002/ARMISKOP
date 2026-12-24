import { useCallback, useEffect, useRef, useState } from 'react';
import { createCanvasMapRenderer } from '../utils/mapRenderer/canvasMapRenderer.js';
import { BUTTON_ZOOM_FACTOR, WHEEL_ZOOM_FACTOR, canvasPoint, canvasViewport, clampCamera, fitCamera, resolveStartCamera, zoomCameraAt } from '../utils/mapRenderer/mapCamera.js';
import { createCanvasMapPointerHandlers } from './canvasMapPointerHandlers.js';

function resolveFit(sceneRef, viewportRef) {
  return sceneRef.current ? fitCamera(sceneRef.current.worldBox, viewportRef.current) : null;
}

// Kamera, mis i zum Canvas mape (REQ-SW-335, REQ-SW-341). Kamera zivi u ref-u da pomjeranje ne
// pokrece React render; stanje se azurira samo za nivo zuma i oblacic.
// tool (editor detalja, REQ-SW-344): { onDown, onMove, onUp, onHover } sa tackom mape; lijevo dugme
// koristi alat, a Shift + prevlacenje pomjera mapu. overlay, minLayerRatio i selectedUnitIds idu rendereru.
// initialCamera je sačuvana kamera ili { box }, okvir koji prvi kadar mora obuhvatiti (REQ-SW-1447).
// Jedinice (REQ-SW-351): onBoxSelect (Shift + okvir), onContextMenu (desni klik), focus { key, x, y }.
// airRangePoints [{ x, y }]: baze izabrane avijacije ciji se domet uvijek crta (REQ-SW-357).
// unitDepth: izabrana dubina jedinica (0-3 ili 'auto'), nezavisno od zuma (REQ-SW-490).
// zone: zona odgovornosti izabrane formacije { path2d, color } (REQ-SW-1246).
// transition: { fromScene, areas, onEnd } pusta prelaz sa ranijeg stanja (REQ-SW-1378); null ga odmah gasi.
function useCanvasMap(scene, {
  fitKey, highlightKey = null, showCities = true, showDecor = true, showCityBorders = false, onSelect = null, onHoverChange = null, tool = null, overlay = null,
  minLayerRatio = 0, selectedUnitIds = null, focusBattle = null, onBoxSelect = null, onContextMenu = null, focus = null, airRangePoints = null,
  unitDepth = null, pickOptions = null, initialCamera = null, onCameraChange = null, zone = null, underlay = null, transition = null
}) {
  const rendererRef = useRef(null);
  const sceneRef = useRef(scene);
  sceneRef.current = scene;
  const optionsRef = useRef(null);
  const canvasRef = useRef(null);
  const cameraRef = useRef(null);
  const initialCameraRef = useRef(initialCamera);
  const onCameraChangeRef = useRef(onCameraChange);
  onCameraChangeRef.current = onCameraChange;
  const viewportRef = useRef({ width: 0, height: 0 });
  const panRef = useRef(null);
  const hoverRef = useRef(null);
  const toolActiveRef = useRef(false);
  const boxRef = useRef(null);
  const [box, setBox] = useState(null);
  const [canvasElement, setCanvasElement] = useState(null);
  const [zoomRatio, setZoomRatio] = useState(1);
  const [isReady, setReady] = useState(false);
  const [hover, setHover] = useState(null);
  const [pointer, setPointer] = useState(null);

  const attachCanvas = useCallback((element) => {
    canvasRef.current = element;
    setCanvasElement(element);
  }, []);

  const applyCamera = useCallback((nextCamera) => {
    const renderer = rendererRef.current;
    const fitView = resolveFit(sceneRef, viewportRef);
    if (!renderer || !fitView || !nextCamera) return;
    const camera = clampCamera(nextCamera, sceneRef.current.worldBox, fitView.scale);
    cameraRef.current = camera;
    renderer.setCamera(camera);
    const ratio = camera.scale / fitView.scale;
    setZoomRatio(ratio);
    onCameraChangeRef.current?.({ cx: camera.cx, cy: camera.cy, zoomRatio: ratio });
  }, []);

  const fit = useCallback(() => applyCamera(resolveFit(sceneRef, viewportRef)), [applyCamera]);

  useEffect(() => {
    if (!canvasElement) return undefined;
    const renderer = createCanvasMapRenderer(canvasElement);
    rendererRef.current = renderer;
    renderer.setScene(sceneRef.current);
    renderer.setOptions(optionsRef.current ?? {});
    let rasterRatio;
    const resize = () => {
      const { width, height, dpr } = canvasViewport(canvasElement, window.devicePixelRatio || 1);
      if (!width || !height) return;

      const previous = viewportRef.current;
      const sizeChanged = width !== previous.width || height !== previous.height;
      if (!sizeChanged && rasterRatio === dpr) return;

      renderer.resize(width, height, dpr);
      const firstResize = rasterRatio === undefined;
      rasterRatio = dpr;
      if (!sizeChanged && !firstResize) return;

      const previousFit = resolveFit(sceneRef, viewportRef);
      viewportRef.current = { width, height };
      const nextFit = resolveFit(sceneRef, viewportRef);
      const camera = cameraRef.current;
      const saved = initialCameraRef.current;
      if (nextFit && !camera && saved) {
        initialCameraRef.current = null;
        applyCamera(resolveStartCamera(saved, viewportRef.current, nextFit));
      } else {
        applyCamera(camera && previousFit && nextFit ? { ...camera, scale: (camera.scale / previousFit.scale) * nextFit.scale } : nextFit);
      }
      if (cameraRef.current) setReady(true);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvasElement);
    window.addEventListener('resize', resize);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', resize);
      renderer.destroy();
      rendererRef.current = null;
    };
  }, [applyCamera, canvasElement]);

  useEffect(() => {
    rendererRef.current?.setScene(scene);
    if (!cameraRef.current) fit();
    else applyCamera(cameraRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene]);

  useEffect(() => {
    if (scene) fit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey]);

  useEffect(() => {
    optionsRef.current = { highlightKey, showCities, showDecor, showCityBorders, hover, overlay, minLayerRatio, selectedUnitIds, focusBattle, airRangePoints, unitDepth, zone, underlay };
    rendererRef.current?.setOptions(optionsRef.current);
  }, [highlightKey, showCities, showDecor, showCityBorders, hover, overlay, minLayerRatio, selectedUnitIds, focusBattle, airRangePoints, unitDepth, zone, underlay]);

  useEffect(() => {
    if (!canvasElement) return undefined;
    const handleWheel = (event) => {
      event.preventDefault();
      const camera = cameraRef.current;
      if (!camera) return;
      const { x, y } = canvasPoint(canvasElement, event);
      const factor = event.deltaY > 0 ? 1 / WHEEL_ZOOM_FACTOR : WHEEL_ZOOM_FACTOR;
      applyCamera(zoomCameraAt(camera, viewportRef.current, factor, x, y));
    };
    canvasElement.addEventListener('wheel', handleWheel, { passive: false });
    return () => canvasElement.removeEventListener('wheel', handleWheel);
  }, [applyCamera, canvasElement]);

  // Renderer se precrtava samo kada se promijeni pogodjeni objekat; oblacic prati kursor.
  const updateHover = (target, screenPoint) => {
    setPointer(target ? screenPoint : null);
    const key = target?.key ?? null;
    if ((hoverRef.current?.key ?? null) === key) return;
    hoverRef.current = target;
    setHover(target);
    onHoverChange?.(target);
  };

  const pointerHandlers = createCanvasMapPointerHandlers({
    refs: { canvasRef, rendererRef, cameraRef, panRef, toolActiveRef, boxRef },
    tool, onSelect, onBoxSelect, onContextMenu, applyCamera, updateHover, setBox, pickOptions
  });

  // Fokus na tacku mape (npr. "Prikazi na mapi"): centar kamere i bar nivo Region. Ceka prvu kameru (isReady),
  // jer prvo uklapanje mape ima odnos 1 i samo ne pokrece novi prikaz. isExact vraca tacno taj kadar i kada je mapa vec uvecana.
  useEffect(() => {
    if (!focus || !cameraRef.current) return;
    const fitView = resolveFit(sceneRef, viewportRef);
    if (!fitView) return;
    const scale = fitView.scale * (focus.zoomRatio ?? 3);
    applyCamera({ cx: focus.x, cy: focus.y, scale: focus.isExact ? scale : Math.max(cameraRef.current.scale, scale) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus?.key, isReady]);

  // Poslije pravljenja renderera i prije prve kamere, pa se novo stanje ne vidi ni jedan kadar prije starog.
  useEffect(() => {
    const renderer = rendererRef.current;
    if (!transition || !canvasElement || !renderer) return undefined;
    renderer.playTransition(transition);
    return () => renderer.stopTransition();
  }, [transition, canvasElement]);

  return {
    attachCanvas,
    pointerHandlers,
    zoomRatio,
    hover,
    pointer,
    box,
    zoomIn: () => cameraRef.current && applyCamera(zoomCameraAt(cameraRef.current, viewportRef.current, BUTTON_ZOOM_FACTOR)),
    zoomOut: () => cameraRef.current && applyCamera(zoomCameraAt(cameraRef.current, viewportRef.current, 1 / BUTTON_ZOOM_FACTOR)),
    fit
  };
}

export default useCanvasMap;
