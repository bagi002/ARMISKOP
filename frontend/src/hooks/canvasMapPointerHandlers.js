import { canvasPoint, panCamera, screenToWorld } from '../utils/mapRenderer/mapCamera.js';

const PAN_THRESHOLD_PX = 3;
const BOX_MIN_PX = 5;

// Mis na Canvas mapi (REQ-SW-341, REQ-SW-344, REQ-SW-351): prevlacenje pomjera mapu, klik bira objekat,
// alat editora koristi lijevo dugme, Shift + prevlacenje crta okvir izbora (onBoxSelect), desni klik
// daje kontekstni meni (onContextMenu).
function createCanvasMapPointerHandlers(ctx) {
  const { refs, tool, onSelect, onBoxSelect, onContextMenu, applyCamera, updateHover, setBox, pickOptions } = ctx;

  const localPoint = (event) => canvasPoint(refs.canvasRef.current, event);
  const toWorld = (point) => {
    const view = refs.rendererRef.current?.getView();
    if (!view) return null;
    const world = screenToWorld(view.camera, view.viewport, point.x, point.y);
    return { x: world.x, y: world.y, screenX: point.x, screenY: point.y, scale: view.camera.scale };
  };
  const pickAt = (point, contextMenu = false) => {
    const options = typeof pickOptions === 'function' ? pickOptions({ contextMenu }) : pickOptions;
    return refs.rendererRef.current?.pick(point.x, point.y, options ?? undefined) ?? null;
  };

  const finishBox = (event) => {
    const box = refs.boxRef.current;
    refs.boxRef.current = null;
    setBox(null);
    const end = localPoint(event);
    if (Math.abs(end.x - box.x0) < BOX_MIN_PX && Math.abs(end.y - box.y0) < BOX_MIN_PX) {
      const target = pickAt(end);
      if (target) onSelect?.(target, { additive: true });
      return;
    }
    const a = toWorld({ x: box.x0, y: box.y0 });
    const b = toWorld(end);
    if (a && b) onBoxSelect({ minX: Math.min(a.x, b.x), maxX: Math.max(a.x, b.x), minY: Math.min(a.y, b.y), maxY: Math.max(a.y, b.y) });
  };

  return {
    onPointerDown(event) {
      if (event.button !== 0 || !refs.cameraRef.current) return;
      const world = tool && !event.shiftKey ? toWorld(localPoint(event)) : null;
      if (world && tool.onDown?.(world) !== false) {
        refs.toolActiveRef.current = true;
        event.currentTarget.setPointerCapture?.(event.pointerId);
        return;
      }
      if (event.shiftKey && onBoxSelect && (!tool || tool.isPassive)) {
        const point = localPoint(event);
        refs.boxRef.current = { x0: point.x, y0: point.y };
        setBox({ x0: point.x, y0: point.y, x1: point.x, y1: point.y });
        event.currentTarget.setPointerCapture?.(event.pointerId);
        return;
      }
      refs.panRef.current = { start: localPoint(event), origin: refs.cameraRef.current, moved: false };
      event.currentTarget.setPointerCapture?.(event.pointerId);
    },
    onPointerMove(event) {
      if (tool) {
        const world = toWorld(localPoint(event));
        if (world && refs.toolActiveRef.current) {
          tool.onMove?.(world);
          return;
        }
        const isBusy = tool.isPassive && Boolean(refs.panRef.current || refs.boxRef.current);
        const isTaken = world && !isBusy ? tool.onHover?.(world) : false;
        if (tool.isPassive && isTaken) return updateHover(null, null);
      }
      if (refs.boxRef.current) {
        const point = localPoint(event);
        setBox({ ...refs.boxRef.current, x1: point.x, y1: point.y });
        return;
      }
      const pan = refs.panRef.current;
      if (pan) {
        const point = localPoint(event);
        const dx = point.x - pan.start.x;
        const dy = point.y - pan.start.y;
        if (!pan.moved && Math.hypot(dx, dy) < PAN_THRESHOLD_PX) return;
        pan.moved = true;
        applyCamera(panCamera(pan.origin, dx, dy));
        return;
      }
      if (tool && !tool.isPassive) return;
      const point = localPoint(event);
      updateHover(pickAt(point), point);
    },
    onPointerUp(event) {
      if (refs.toolActiveRef.current) {
        refs.toolActiveRef.current = false;
        const world = toWorld(localPoint(event));
        // Pasivan alat koji nije ništa pomjerio prepušta klik karti.
        const isDone = world && tool?.onUp?.(world);
        if (tool?.isPassive && isDone === false) onSelect?.(pickAt(localPoint(event)), { additive: false, world });
        return;
      }
      if (refs.boxRef.current) {
        finishBox(event);
        return;
      }
      const pan = refs.panRef.current;
      refs.panRef.current = null;
      if (!pan || pan.moved) return;
      const point = localPoint(event);
      onSelect?.(pickAt(point), { additive: false, world: toWorld(point) });
    },
    onPointerCancel() {
      refs.panRef.current = null;
      refs.boxRef.current = null;
      setBox(null);
      if (refs.toolActiveRef.current) tool?.onCancel?.();
      refs.toolActiveRef.current = false;
    },
    onPointerLeave() {
      if (!refs.panRef.current) updateHover(null, null);
      tool?.onHover?.(null);
    },
    onContextMenu(event) {
      if (!onContextMenu) return;
      event.preventDefault();
      const point = localPoint(event);
      onContextMenu(pickAt(point, true), { ...point, world: toWorld(point) });
    }
  };
}

export { createCanvasMapPointerHandlers };
