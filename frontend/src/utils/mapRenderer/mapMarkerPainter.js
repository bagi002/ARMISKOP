import { MAP_KM_PER_UNIT } from '../mapEngine.js';
import { worldToScreen } from './mapCamera.js';
import { layerAlpha } from './mapZoomLevels.js';

// Isticanje drzave, radijusi, gradovi i bitke (REQ-SW-340, REQ-SW-341); jedinice crta mapUnitPainter. Radijusi bitke i
// grada dolaze iz pravila bitaka simulacije (REQ-SW-358).
const BATTLE_ICON_PX = 11;
const BATTLE_RING_PX = BATTLE_ICON_PX + 3;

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
    ctx.lineWidth = (battle.id === view.focusBattle?.id ? 2.8 : 1.2) / view.scale;
    ctx.beginPath();
    ctx.arc(battle.x, battle.y, scene.rules.battleRadiusKm / MAP_KM_PER_UNIT, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.lineWidth = 1.2 / view.scale;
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
  ctx.lineWidth = 4;
  ctx.strokeStyle = battle.attackerColor ?? '#ffb4a8';
  ctx.beginPath();
  ctx.arc(x, y, BATTLE_RING_PX, Math.PI / 2, Math.PI * 1.5);
  ctx.stroke();
  ctx.strokeStyle = battle.defenderColor ?? '#ffb4a8';
  ctx.beginPath();
  ctx.arc(x, y, BATTLE_RING_PX, -Math.PI / 2, Math.PI / 2);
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
    // Na karti jedne bitke njena ikonica bi pokrila učesnike.
    if (battle.id === view.focusBattle?.id) continue;
    const point = worldToScreen(view.camera, view.viewport, battle.x, battle.y);
    paintBattleIcon(ctx, battle, point.x, point.y, view.hover?.kind === 'battle' && view.hover.battle.id === battle.id);
  }
}

export { BATTLE_RING_PX, paintBattleIcon, paintBattles, paintCities, paintFog, paintHighlight, paintRadii };
