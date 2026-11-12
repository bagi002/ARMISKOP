import { layerAlpha } from './mapZoomLevels.js';

// Kozmeticki detalji (REQ-SW-336..339) u koordinatama mape; svaki sloj ima providnost svog
// raspona zuma i preskace se dok je nevidljiv.
function withAlpha(ctx, alpha, paint) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  paint();
  ctx.restore();
}

function paintDecorLayers(ctx, scene, view) {
  const paths = scene.decorPaths;
  const px = (value) => value / view.scale;
  const ratio = view.layerRatio;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  withAlpha(ctx, layerAlpha('waves', ratio), () => {
    ctx.strokeStyle = 'rgba(160, 215, 230, 0.45)';
    ctx.lineWidth = px(1.1);
    ctx.stroke(paths.waves);
  });
  // Suma je skoro neprovidno zelena (ne tamni boju drzave u maslinastu), krosnje svijetle sa sjenkom.
  withAlpha(ctx, layerAlpha('forestPatches', ratio) * 0.85, () => {
    ctx.fillStyle = 'rgb(44, 98, 50)';
    ctx.fill(paths.forestPatches);
    ctx.strokeStyle = 'rgba(18, 48, 24, 0.8)';
    ctx.lineWidth = px(1);
    ctx.stroke(paths.forestPatches);
  });
  withAlpha(ctx, layerAlpha('forests', ratio), () => {
    ctx.fillStyle = 'rgba(14, 38, 18, 0.55)';
    ctx.fill(paths.forestShadows);
    ctx.fillStyle = 'rgba(84, 146, 72, 0.95)';
    ctx.fill(paths.forestCrowns);
  });
  withAlpha(ctx, layerAlpha('rivers', ratio), () => {
    ctx.strokeStyle = '#5aa9d6';
    for (const bucket of paths.rivers) {
      ctx.lineWidth = Math.max(bucket.width, px(1));
      ctx.stroke(bucket.path);
    }
    ctx.fillStyle = '#4f9ccc';
    ctx.fill(paths.lakes);
    ctx.strokeStyle = '#2e6f97';
    ctx.lineWidth = px(1);
    ctx.stroke(paths.lakes);
  });
  withAlpha(ctx, layerAlpha('roads', ratio), () => {
    ctx.strokeStyle = 'rgba(240, 225, 190, 0.7)';
    ctx.lineWidth = px(1.2);
    ctx.stroke(paths.roads);
    ctx.strokeStyle = 'rgba(70, 46, 12, 0.85)';
    ctx.lineWidth = px(3.4);
    ctx.stroke(paths.highways);
    ctx.strokeStyle = '#f2c46b';
    ctx.lineWidth = px(2);
    ctx.stroke(paths.highways);
  });
  withAlpha(ctx, layerAlpha('railways', ratio), () => {
    ctx.strokeStyle = '#26282b';
    ctx.lineWidth = px(2.6);
    ctx.stroke(paths.railways);
    ctx.strokeStyle = '#ece6d8';
    ctx.lineWidth = px(1.3);
    ctx.lineCap = 'butt';
    ctx.setLineDash([px(5), px(5)]);
    ctx.stroke(paths.railways);
    ctx.setLineDash([]);
  });
  withAlpha(ctx, Math.min(layerAlpha('roads', ratio), layerAlpha('rivers', ratio)), () => {
    ctx.fillStyle = '#d9d2c3';
    ctx.fill(paths.bridges);
    ctx.strokeStyle = '#3a3a3a';
    ctx.lineWidth = px(0.8);
    ctx.stroke(paths.bridges);
  });
  withAlpha(ctx, layerAlpha('settlements', ratio), () => {
    ctx.fillStyle = 'rgba(236, 228, 212, 0.9)';
    ctx.fill(paths.settlements);
    ctx.strokeStyle = 'rgba(40, 40, 40, 0.6)';
    ctx.lineWidth = px(0.5);
    ctx.stroke(paths.settlements);
  });
}

export { paintDecorLayers };
