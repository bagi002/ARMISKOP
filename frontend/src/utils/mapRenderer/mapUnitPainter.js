import { buildUnitSymbol, groupUnitsForDisplay } from '../mapEngine.js';
import { worldToScreen } from './mapCamera.js';
import { isEntryGuerrilla, paintGuerrillaMark } from './guerrillaMarkPainter.js';
import { resolvePlateRect } from './unitSymbolCanvas.js';
import { drawUnitSprite } from './unitSpriteCache.js';

// Jedinice na mapi (REQ-SW-351, REQ-SW-341): oznake se pripreme jednom po sceni i nivou zuma, a zatim se samo crtaju.
const UNIT_SYMBOL_SCALE = 0.42;
// Rub oko ekrana: sjenka, okvir izbora i gerilska znacka vire preko podloge.
const CULL_MARGIN_PX = 12;
// Providnost jedinica van bitke na karti bitke (REQ-SW-1452).
const OUTSIDE_ALPHA = 0.35;
const entriesCache = new WeakMap();

function toEntry(entry, unit, byId) {
  const number = entry.isGroup && entry.count > 1 ? `${unit.symbolSpec.number ?? ''} (${entry.count})` : unit.symbolSpec.number;
  const spec = { ...unit.symbolSpec, number };
  const prepared = { ...entry, unit };
  return Object.freeze({ ...prepared, symbol: buildUnitSymbol(spec), spriteKey: JSON.stringify(spec), isGuerrilla: isEntryGuerrilla(prepared, byId) });
}

// Prikazane oznake za nivo zuma, isto za crtanje i pogodak misa. Spisak je zamrznut: kes dijele oba, pa bi ga
// promjena na mjestu (npr. reverse) okretala pri svakom pomjeraju misa i oznake bi treperile (#434).
function resolveUnitEntries(scene, view) {
  if (!scene.units.length) return [];
  const level = view.level.minUnitLevel;
  const perScene = entriesCache.get(scene) ?? new Map();
  entriesCache.set(scene, perScene);
  if (perScene.has(level)) return perScene.get(level);
  const byId = new Map(scene.units.map((unit) => [String(unit.id), unit]));
  const entries = Object.freeze(groupUnitsForDisplay(scene.units, level, { grid: scene.grid, ownerByCell: scene.holderByCell })
    .filter((entry) => byId.get(String(entry.nodeId))?.symbolSpec)
    .map((entry) => toEntry(entry, byId.get(String(entry.nodeId)), byId)));
  perScene.set(level, entries);
  return entries;
}

function resolveEntryRect(view, entry) {
  const point = worldToScreen(view.camera, view.viewport, entry.x, entry.y);
  return { point, rect: resolvePlateRect(entry.symbol, { x: point.x, y: point.y, scale: UNIT_SYMBOL_SCALE }) };
}

function isOnScreen({ width, height }, rect) {
  return rect.x + rect.w >= -CULL_MARGIN_PX && rect.y + rect.h >= -CULL_MARGIN_PX
    && rect.x <= width + CULL_MARGIN_PX && rect.y <= height + CULL_MARGIN_PX;
}

function isEntryOnScreen(view, entry) {
  return Boolean(entry.symbol) && isOnScreen(view.viewport, resolveEntryRect(view, entry).rect);
}

// Vidljive oznake sa pravougaonikom na ekranu, za slojeve koji ih dopunjuju (REQ-SW-1375).
function listUnitPlates(view) {
  return resolveUnitEntries(view.scene, view).map((entry) => ({ entry, rect: resolveEntryRect(view, entry).rect })).filter(({ rect }) => isOnScreen(view.viewport, rect));
}

// Najgornja oznaka pod misem: redoslijed obrnut od crtanja, bez izmjene spiska.
function findUnitEntryAt(view, screenX, screenY, padding) {
  const entries = resolveUnitEntries(view.scene, view);
  for (let index = entries.length - 1; index >= 0; index -= 1) {
    const { rect } = resolveEntryRect(view, entries[index]);
    if (screenX >= rect.x - padding && screenX <= rect.x + rect.w + padding
      && screenY >= rect.y - padding && screenY <= rect.y + rect.h + padding) return entries[index];
  }
  return null;
}

function isEntrySelected(entry, selected) {
  return Boolean(selected?.size) && (selected.has(entry.nodeId) || entry.memberIds.some((id) => selected.has(id)));
}

// Polozaj i providnost stizu spolja kada oznaka klizi u prelazu (REQ-SW-1378).
function paintUnitEntry(ctx, scene, view, entry, alpha = 1) {
  if (alpha <= 0.01) return;
  const { point, rect } = resolveEntryRect(view, entry);
  if (!isOnScreen(view.viewport, rect)) return;
  ctx.globalAlpha = alpha;
  if (isEntrySelected(entry, view.selectedUnitIds)) {
    ctx.save();
    ctx.strokeStyle = '#9be7ff';
    ctx.lineWidth = 3;
    ctx.strokeRect(rect.x - 2, rect.y - 2, rect.w + 4, rect.h + 4);
    ctx.restore();
  }
  drawUnitSprite(ctx, scene, entry, { x: point.x, y: point.y, scale: UNIT_SYMBOL_SCALE, dpr: view.viewport.dpr ?? 1 });
  if (entry.isGuerrilla) paintGuerrillaMark(ctx, rect);
  ctx.globalAlpha = 1;
}

// `focusBattle.unitIds` prigušuje sve ostale oznake; pogodak miša se ne mijenja.
// Formacije se grupisu po nivou zuma, izabrane dobijaju svijetli okvir, sjenka odvaja oznaku od boje drzave (REQ-SW-616).
function paintUnits(ctx, scene, view) {
  const focus = view.focusBattle?.unitIds;
  for (const entry of resolveUnitEntries(scene, view)) paintUnitEntry(ctx, scene, view, entry, !focus || isEntrySelected(entry, focus) ? 1 : OUTSIDE_ALPHA);
}

export { findUnitEntryAt, isEntryOnScreen, listUnitPlates, paintUnitEntry, paintUnits, resolveUnitEntries };
