import { worldToScreen } from './mapCamera.js';
import { MAP_FONT_FAMILY } from './mapFonts.js';

const PATROL_COLOR = '#f2b84b';

function paintBadge(ctx, point, text, fill, stroke) {
  ctx.beginPath();
  ctx.arc(point.x, point.y, 10, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 10px ${MAP_FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, point.x, point.y + 0.5);
}

// Patrola: tackasta linija izmedju tacaka P1 i P2; tacka ka kojoj jedinica sada ide je istaknuta.
function paintPatrol(ctx, view, patrol) {
  const points = patrol.points.map(([x, y]) => worldToScreen(view.camera, view.viewport, x, y));
  if (points.length === 2) {
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    ctx.lineTo(points[1].x, points[1].y);
    ctx.strokeStyle = PATROL_COLOR;
    ctx.lineWidth = 2;
    ctx.setLineDash([2, 6]);
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.setLineDash([]);
  }
  points.forEach((point, index) => {
    const isActive = index === patrol.activeIndex;
    paintBadge(ctx, point, `P${index + 1}`, isActive ? '#8a5a12' : '#3d2a0a', isActive ? '#ffffff' : PATROL_COLOR);
  });
}

// Rucno naredjenje plavo; naredjenje generala (AI) narandzasto, gusce isprekidano i sa oznakom AI (REQ-SW-402).
const ROUTE_STYLES = Object.freeze({
  manual: { line: '#9be7ff', dash: [7, 5], markFill: '#0b3550' },
  general: { line: '#ff9f43', dash: [3, 4], markFill: '#5a2f08' }
});

// Putanje izabranih jedinica (REQ-SW-351): isprekidana linija i krug sa brojem poteza dolaska.
function createUnitRouteOverlay(routes) {
  return (ctx, view) => {
    for (const route of routes) {
      if (route.patrol) paintPatrol(ctx, view, route.patrol);
      if (route.points.length < 2) continue;
      const style = route.byGeneral ? ROUTE_STYLES.general : ROUTE_STYLES.manual;
      const points = route.points.map(([x, y]) => worldToScreen(view.camera, view.viewport, x, y));
      ctx.beginPath();
      points.forEach((point, index) => (index === 0 ? ctx.moveTo(point.x, point.y) : ctx.lineTo(point.x, point.y)));
      ctx.strokeStyle = 'rgba(10, 16, 14, 0.75)';
      ctx.lineWidth = 5;
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.strokeStyle = style.line;
      ctx.lineWidth = 2;
      ctx.setLineDash(style.dash);
      ctx.stroke();
      ctx.setLineDash([]);
      if (route.byGeneral) {
        const end = points[points.length - 1];
        paintBadge(ctx, { x: end.x + 16, y: end.y - 16 }, 'AI', style.markFill, style.line);
      }
      for (const mark of route.marks) {
        const point = worldToScreen(view.camera, view.viewport, mark.x, mark.y);
        ctx.beginPath();
        ctx.arc(point.x, point.y, 8, 0, Math.PI * 2);
        ctx.fillStyle = style.markFill;
        ctx.fill();
        ctx.strokeStyle = style.line;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = `600 10px ${MAP_FONT_FAMILY}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(mark.turn), point.x, point.y + 0.5);
      }
    }
  };
}

export { createUnitRouteOverlay };
