// Zona odgovornosti izabrane formacije (REQ-SW-1246): blago zasjencenje i obris, u svjetskom sloju
// ispod oznaka jedinica. Sjenka je tamna jer je teritorija vec u boji drzave (Issue #665). zone: { path2d }.
const ZONE_SHADE = 'rgba(8, 12, 10, 0.24)';

function paintResponsibilityZone(ctx, zone, scale) {
  if (!zone?.path2d) return;
  ctx.save();
  ctx.fillStyle = ZONE_SHADE;
  ctx.fill(zone.path2d, 'evenodd');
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
