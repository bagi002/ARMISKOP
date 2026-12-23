import { worldToScreen } from './mapCamera.js';
import { BATTLE_RING_PX, paintBattleIcon } from './mapMarkerPainter.js';
import { isEntryOnScreen, paintUnitEntry, resolveUnitEntries } from './mapUnitPainter.js';
import { applyScreenTransform, applyWorldTransform, paintMapBase } from './mapScenePainter.js';
import {
  MAX_MOVING_UNITS, buildTimeline, buildUnitMotions, phaseProgress, pulseLevel, resolveMotionPoint
} from './mapTransitionTimeline.js';

// Prelaz mape izmedju dva stanja (REQ-SW-1378). Podloga sa drzavama i natpisima nacrta se jednom za staro i jednom za
// novo stanje; svaki kadar samo pretapa te dvije slike i crta jedinice i bitke preko njih.
const RING_GROWTH_PX = 34;

function paintLayer(view, staticCache) {
  const { width, height, dpr } = view.viewport;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * dpr));
  canvas.height = Math.max(1, Math.round(height * dpr));
  paintMapBase(canvas.getContext('2d'), view, staticCache);
  return canvas;
}

function drawLayer(ctx, canvas, alpha) {
  if (alpha <= 0) return;
  ctx.globalAlpha = alpha;
  ctx.drawImage(canvas, 0, 0);
}

// Zbir dvije providnosti daje tacan preliv i nad poluprovidnim plicakom.
function paintBlend(ctx, { from, to }, progress) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  drawLayer(ctx, from, 1 - progress);
  ctx.globalCompositeOperation = 'lighter';
  drawLayer(ctx, to, progress);
  ctx.restore();
}

function paintAreaGlow(ctx, view, areas, progress) {
  const strength = Math.sin(Math.PI * progress);
  if (strength <= 0.01) return;
  ctx.save();
  applyWorldTransform(ctx, view);
  ctx.lineJoin = 'round';
  for (const path of areas) {
    ctx.globalAlpha = strength * 0.28;
    ctx.fillStyle = '#ffffff';
    ctx.fill(path, 'evenodd');
    ctx.globalAlpha = strength;
    ctx.strokeStyle = '#fff3c4';
    ctx.lineWidth = 3 / view.scale;
    ctx.stroke(path);
  }
  ctx.restore();
}

function paintRing(ctx, point, radius, alpha) {
  if (alpha <= 0.01) return;
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
  ctx.strokeStyle = '#ffd9a0';
  ctx.lineWidth = 2.5;
  ctx.stroke();
}

function prepareBattles(fromScene, toScene) {
  const before = new Set(fromScene.battles.map((battle) => battle.id));
  const after = new Set(toScene.battles.map((battle) => battle.id));
  return {
    ongoing: toScene.battles.filter((battle) => before.has(battle.id)),
    started: toScene.battles.filter((battle) => !before.has(battle.id)),
    ended: fromScene.battles.filter((battle) => !after.has(battle.id))
  };
}

function paintBattlePhase(ctx, view, { battles, timeline }, time) {
  const change = phaseProgress(timeline.territory, time);
  const reveal = phaseProgress(timeline.battle, time);
  const pulse = pulseLevel(time);
  const paint = (battle, alpha, isPulsing) => {
    if (alpha <= 0.01) return null;
    const point = worldToScreen(view.camera, view.viewport, battle.x, battle.y);
    if (isPulsing) paintRing(ctx, point, BATTLE_RING_PX + 3 + pulse * 5, alpha * pulse * 0.7);
    ctx.globalAlpha = alpha;
    paintBattleIcon(ctx, battle, point.x, point.y, false);
    return point;
  };
  ctx.save();
  for (const battle of battles.ended) paint(battle, 1 - change, false);
  for (const battle of battles.ongoing) paint(battle, 1, true);
  for (const battle of battles.started) {
    const point = paint(battle, Math.min(1, reveal * 4), reveal === 1);
    if (point) paintRing(ctx, point, BATTLE_RING_PX + reveal * RING_GROWTH_PX, 1 - reveal);
  }
  ctx.restore();
}

function paintUnitPhase(ctx, view, fromView, { units, timeline }, time) {
  const move = phaseProgress(timeline.move, time);
  const fade = phaseProgress({ start: timeline.move.start, duration: timeline.move.duration || 300 }, time);
  for (const entry of units.gone) paintUnitEntry(ctx, fromView.scene, fromView, entry, 1 - fade);
  for (const motion of units.motions) {
    paintUnitEntry(ctx, view.scene, view, units.isSkipped ? motion.entry : resolveMotionPoint(motion, move), motion.origin ? 1 : fade);
  }
}

function prepareUnits(fromView, view) {
  const units = buildUnitMotions(resolveUnitEntries(fromView.scene, fromView), resolveUnitEntries(view.scene, view));
  const moving = units.motions.filter((motion) => motion.isMoving && (isEntryOnScreen(view, motion.entry) || isEntryOnScreen(view, motion.origin)));
  const isSkipped = moving.length > MAX_MOVING_UNITS;
  return { ...units, isSkipped, hasMoves: moving.length > 0 && !isSkipped };
}

// transition: { fromScene, areas: [Path2D] }. paint vraca false kada je prelaz zavrsen.
function createMapTransition({ fromScene, areas = [] }) {
  let prepared = null;
  let start = null;

  function prepare(view, staticCache) {
    const fromView = { ...view, scene: fromScene };
    const units = prepareUnits(fromView, view);
    const battles = prepareBattles(fromScene, view.scene);
    return {
      fromView, units, battles,
      minUnitLevel: view.level.minUnitLevel,
      layers: { from: paintLayer(fromView, staticCache), to: paintLayer(view, staticCache) },
      timeline: buildTimeline({ hasMoves: units.hasMoves, hasTerritory: areas.length > 0, hasNewBattles: battles.started.length > 0 })
    };
  }

  return {
    // Promjena velicine prozora trazi nove slike podloge, a tok se nastavlja.
    invalidate() { prepared = null; },
    paint(ctx, view, now, staticCache) {
      const isFirst = !prepared || prepared.minUnitLevel !== view.level.minUnitLevel;
      if (isFirst) prepared = prepare(view, staticCache);
      // Sat krece tek poslije pripreme, da spori prvi kadar ne pojede pocetak kretanja.
      if (start === null && !isFirst) start = now;
      const time = start === null ? 0 : now - start;
      const { timeline, layers, fromView } = prepared;
      if (time >= timeline.end) return false;
      paintBlend(ctx, layers, phaseProgress(timeline.territory, time));
      if (timeline.glow.duration) paintAreaGlow(ctx, view, areas, phaseProgress(timeline.glow, time));
      applyScreenTransform(ctx, view);
      paintUnitPhase(ctx, view, fromView, prepared, time);
      paintBattlePhase(ctx, view, prepared, time);
      return true;
    }
  };
}

export { createMapTransition };
