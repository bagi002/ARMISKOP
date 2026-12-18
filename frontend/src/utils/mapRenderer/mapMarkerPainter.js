import { MAP_KM_PER_UNIT, buildUnitSymbol, groupUnitsForDisplay } from '../mapEngine.js';
import { worldToScreen } from './mapCamera.js';
import { layerAlpha } from './mapZoomLevels.js';
import { paintUnitSymbol, resolvePlateRect } from './unitSymbolCanvas.js';
import { isEntryGuerrilla, paintGuerrillaMark } from './guerrillaMarkPainter.js';

// Isticanje drzave, radijusi, gradovi, bitke i jedinice (REQ-SW-340, REQ-SW-341). Radijusi bitke i
// grada dolaze iz pravila bitaka simulacije (REQ-SW-358).
const BATTLE_ICON_PX = 11;
export const UNIT_SYMBOL_SCALE = 0.42;

// U koordinatama mape: ostale drzave se zatamnjuju, istaknuta dobija okvir.
function paintHighlight(ctx, scene, highlightKey, scale) {
  if (!highlightKey) return;
  const highlighted = scene.states.find((state) => state.key === highlightKey);
  if (!highlighted) return;
  ctx.fillStyle = 'rgba(8, 14, 18, 0.55)';
  for (const state of scene.states) {
    if (state.key !== highlightKey) ctx.fill(state.path, 'evenodd');
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.fill(highlighted.path, 'evenodd');
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.4 / scale;
  ctx.stroke(highlighted.path);
}

// Magla rata (REQ-SW-616): celije van vidokruga igraca su zatamnjene i blago srafirane; granice ostaju vidljive.
function paintFog(ctx, scene, scale) {
  if (!scene.fogPath) return;
  ctx.save();
  ctx.fillStyle = 'rgba(10, 14, 20, 0.58)';
  ctx.fill(scene.fogPath, 'evenodd');
  ctx.clip(scene.fogPath, 'evenodd');
  ctx.strokeStyle = 'rgba(190, 205, 215, 0.07)';
  ctx.lineWidth = 1 / scale;
  const box = scene.worldBox;
  const step = 14 / scale;
  ctx.beginPath();
  for (let offset = -box.height; offset < box.width; offset += step) {
    ctx.moveTo(box.x + offset, box.y);
    ctx.lineTo(box.x + offset + box.height, box.y + box.height);
  }
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = 'rgba(200, 215, 225, 0.35)';
  ctx.lineWidth = 1.2 / scale;
  ctx.setLineDash([3 / scale, 3 / scale]);
  ctx.stroke(scene.fogPath);
  ctx.restore();
}

function paintRadii(ctx, scene, view) {
  const alpha = layerAlpha('radii', view.layerRatio);
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineWidth = 1.2 / view.scale;
  ctx.setLineDash([4 / view.scale, 4 / view.scale]);
  ctx.strokeStyle = 'rgba(255, 123, 123, 0.9)';
  ctx.fillStyle = 'rgba(224, 72, 72, 0.08)';
  for (const battle of scene.battles) {
    ctx.beginPath();
    ctx.arc(battle.x, battle.y, scene.rules.battleRadiusKm / MAP_KM_PER_UNIT, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(241, 199, 91, 0.75)';
  for (const city of view.showCities ? scene.cities : []) {
    ctx.beginPath();
    ctx.arc(city.x, city.y, scene.rules.cityRadiusKm / MAP_KM_PER_UNIT, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

// Ostali koraci su u pikselima ekrana.
function paintCities(ctx, scene, view) {
  if (!view.showCities) return;
  const alpha = layerAlpha('cities', view.layerRatio);
  for (const city of scene.cities) {
    const cityAlpha = city.isCapital ? 1 : alpha;
    if (cityAlpha <= 0.01) continue;
    const point = worldToScreen(view.camera, view.viewport, city.x, city.y);
    const isHovered = view.hover?.kind === 'city' && view.hover.city.id === city.id;
    ctx.globalAlpha = cityAlpha;
    if (city.isCapital) {
      ctx.beginPath();
      ctx.arc(point.x, point.y, city.pixelRadius * 1.6, 0, Math.PI * 2);
      ctx.strokeStyle = '#f1c75b';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(point.x, point.y, city.pixelRadius, 0, Math.PI * 2);
    ctx.fillStyle = city.isCapital ? '#f1c75b' : '#f4f1e6';
    ctx.fill();
    ctx.strokeStyle = isHovered ? '#ffffff' : '#1b2420';
    ctx.lineWidth = isHovered ? 2.5 : 1.5;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

// Ikona bitke (REQ-SW-616): prsten u bojama napadaca (lijevo) i branioca (desno), ukrsteni maceve.
function paintBattleIcon(ctx, battle, x, y, isHovered) {
  const ring = BATTLE_ICON_PX + 3;
  ctx.lineWidth = 4;
  ctx.strokeStyle = battle.attackerColor ?? '#ffb4a8';
  ctx.beginPath();
  ctx.arc(x, y, ring, Math.PI / 2, Math.PI * 1.5);
  ctx.stroke();
  ctx.strokeStyle = battle.defenderColor ?? '#ffb4a8';
  ctx.beginPath();
  ctx.arc(x, y, ring, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, BATTLE_ICON_PX, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(122, 22, 22, 0.92)';
  ctx.fill();
  ctx.strokeStyle = isHovered ? '#ffffff' : '#1b0d0d';
  ctx.lineWidth = isHovered ? 2.5 : 1.5;
  ctx.stroke();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  const arm = BATTLE_ICON_PX * 0.55;
  ctx.beginPath();
  ctx.moveTo(x - arm, y - arm);
  ctx.lineTo(x + arm, y + arm);
  ctx.moveTo(x + arm, y - arm);
  ctx.lineTo(x - arm, y + arm);
  ctx.stroke();
}

function paintBattles(ctx, scene, view) {
  for (const battle of scene.battles) {
    const point = worldToScreen(view.camera, view.viewport, battle.x, battle.y);
    paintBattleIcon(ctx, battle, point.x, point.y, view.hover?.kind === 'battle' && view.hover.battle.id === battle.id);
  }
}

// Prikazane oznake jedinica za nivo zuma (isto za crtanje i pogodak misa). Rezultat se kesira po sceni i
// nivou jer polozaj formacije (REQ-SW-924) trazi pretragu celija kontrole.
const entriesCache = new WeakMap();

function resolveUnitEntries(scene, view) {
  if (!scene.units.length) return [];
  const level = view.level.minUnitLevel;
  const perScene = entriesCache.get(scene) ?? new Map();
  entriesCache.set(scene, perScene);
  if (perScene.has(level)) return perScene.get(level);
  const byId = new Map(scene.units.map((unit) => [String(unit.id), unit]));
  const entries = groupUnitsForDisplay(scene.units, level, { grid: scene.grid, ownerByCell: scene.holderByCell })
    .map((entry) => ({ ...entry, unit: byId.get(String(entry.nodeId)) }))
    .filter((entry) => entry.unit?.symbolSpec);
  perScene.set(level, entries);
  return entries;
}

function isEntrySelected(entry, selected) {
  return Boolean(selected?.size) && (selected.has(entry.nodeId) || entry.memberIds.some((id) => selected.has(id)));
}

// Jedinice na mapi (REQ-SW-351); formacije se grupisu po nivou zuma, izabrane dobijaju svijetli okvir,
// sjenka odvaja oznaku od boje drzave (REQ-SW-616).
function paintUnits(ctx, scene, view) {
  const selected = view.selectedUnitIds;
  const byId = new Map(scene.units.map((unit) => [String(unit.id), unit]));
  for (const entry of resolveUnitEntries(scene, view)) {
    const { unit } = entry;
    const point = worldToScreen(view.camera, view.viewport, entry.x, entry.y);
    const number = entry.isGroup && entry.count > 1 ? `${unit.symbolSpec.number ?? ''} (${entry.count})` : unit.symbolSpec.number;
    const symbol = buildUnitSymbol({ ...unit.symbolSpec, number });
    const placement = { x: point.x, y: point.y, scale: UNIT_SYMBOL_SCALE };
    if (isEntrySelected(entry, selected)) {
      const rect = resolvePlateRect(symbol, placement);
      ctx.save();
      ctx.strokeStyle = '#9be7ff';
      ctx.lineWidth = 3;
      ctx.strokeRect(rect.x - 2, rect.y - 2, rect.w + 4, rect.h + 4);
      ctx.restore();
    }
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 1;
    paintUnitSymbol(ctx, symbol, { ...placement, plate: true });
    ctx.restore();
    if (isEntryGuerrilla(entry, byId)) paintGuerrillaMark(ctx, resolvePlateRect(symbol, placement));
  }
}

export { paintBattles, paintCities, paintFog, paintHighlight, paintRadii, paintUnits, resolveUnitEntries };
