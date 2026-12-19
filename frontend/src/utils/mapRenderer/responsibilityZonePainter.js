// Zona odgovornosti izabrane formacije (REQ-SW-1246): poluprozirna ispuna u boji drzave i obris,
// u svjetskom sloju ispod oznaka jedinica. zone: { path2d, color }.
const FALLBACK_COLOR = '#6b7a74';

function paintResponsibilityZone(ctx, zone, scale) {
  if (!zone?.path2d) return;
  ctx.save();
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = zone.color ?? FALLBACK_COLOR;
  ctx.fill(zone.path2d, 'evenodd');
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(10, 16, 14, 0.7)';
  ctx.lineWidth = 4 / scale;
  ctx.lineJoin = 'round';
  ctx.stroke(zone.path2d);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2 / scale;
  ctx.setLineDash([6 / scale, 4 / scale]);
  ctx.stroke(zone.path2d);
  ctx.restore();
}

export { paintResponsibilityZone };
