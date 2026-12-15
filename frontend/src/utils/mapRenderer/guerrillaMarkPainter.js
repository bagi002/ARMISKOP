// Gerila (REQ-SW-698): oznaka ili bar jedna njena jedinica je gerilska.
function isEntryGuerrilla(entry, byId) {
  return Boolean(entry.unit?.isGuerrilla) || entry.memberIds.some((id) => byId.get(String(id))?.isGuerrilla);
}

// Gerilska oznaka se razlikuje od redovne: isprekidan narandzast okvir i znacka "G" (REQ-SW-830).
function paintGuerrillaMark(ctx, rect) {
  ctx.save();
  ctx.strokeStyle = '#ff9f1c';
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 3]);
  ctx.strokeRect(rect.x - 3, rect.y - 3, rect.w + 6, rect.h + 6);
  ctx.setLineDash([]);
  const r = 6;
  const cx = rect.x + rect.w + 2;
  const cy = rect.y - 2;
  ctx.fillStyle = '#ff9f1c';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1b1b1b';
  ctx.font = 'bold 9px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('G', cx, cy + 0.5);
  ctx.restore();
}

export { isEntryGuerrilla, paintGuerrillaMark };
