import { SQRT3 } from '../mapEngine.js';
import { worldToScreen } from '../mapRenderer/mapCamera.js';

// Sloj alata editora detalja (REQ-SW-344) u pikselima ekrana: izabrana rijeka sa tackama, linija koja se
// crta, cetka sume, objekat ispod gumice i zapoceta veza puta.
function strokePolyline(ctx, view, points, style) {
  if (points.length < 2) return;
  ctx.beginPath();
  points.forEach(([x, y], index) => {
    const point = worldToScreen(view.camera, view.viewport, x, y);
    if (index === 0) ctx.moveTo(point.x, point.y); else ctx.lineTo(point.x, point.y);
  });
  ctx.strokeStyle = style.color;
  ctx.lineWidth = style.width;
  ctx.setLineDash(style.dash ?? []);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.setLineDash([]);
}

function paintHandles(ctx, view, points) {
  points.forEach(([x, y], index) => {
    const point = worldToScreen(view.camera, view.viewport, x, y);
    ctx.beginPath();
    ctx.arc(point.x, point.y, index === 0 || index === points.length - 1 ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fillStyle = index === 0 ? '#9be7ff' : '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#0b3550';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  });
}

function createDecorEditorOverlay(state) {
  return (ctx, view) => {
    if (state.handles?.length) {
      strokePolyline(ctx, view, state.handles, { color: 'rgba(255, 255, 255, 0.85)', width: 1.5, dash: [5, 4] });
      paintHandles(ctx, view, state.handles);
    }
    if (state.drawing?.length) strokePolyline(ctx, view, state.drawing, { color: '#7fd0ff', width: 3 });
    if (state.target) {
      const points = state.target.kind === 'lake' ? [...state.target.item.points, state.target.item.points[0]] : state.target.item.points;
      strokePolyline(ctx, view, points, { color: '#ff6b6b', width: 4 });
    }
    if (state.pendingCity && state.hover) {
      const city = [state.pendingCity.x, state.pendingCity.y];
      strokePolyline(ctx, view, [city, [state.hover.x, state.hover.y]], { color: '#f2c46b', width: 2, dash: [6, 4] });
    }
    if (state.brushRadius && state.hover) {
      const point = worldToScreen(view.camera, view.viewport, state.hover.x, state.hover.y);
      ctx.beginPath();
      ctx.arc(point.x, point.y, state.brushRadius * SQRT3 * view.camera.scale, 0, Math.PI * 2);
      ctx.strokeStyle = state.brushMode === 'add' ? '#9be27a' : '#ff9a7a';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    if (state.strokeCells?.length) {
      ctx.fillStyle = state.brushMode === 'add' ? 'rgba(120, 220, 110, 0.45)' : 'rgba(255, 120, 100, 0.45)';
      for (const [x, y] of state.strokeCells) {
        const point = worldToScreen(view.camera, view.viewport, x, y);
        ctx.beginPath();
        ctx.arc(point.x, point.y, 0.8 * view.camera.scale, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  };
}

export { createDecorEditorOverlay };
