import { resolveWeaponUnitPoints } from '../../../shared/weapons/weaponPoints.js';

function resolveWeaponPoints(stats) {
  return resolveWeaponUnitPoints(stats);
}

function resolvePricePerPoint(price, points) {
  const normalizedPrice = Number(price);
  const normalizedPoints = Number(points);

  if (!Number.isFinite(normalizedPrice) || !Number.isFinite(normalizedPoints) || normalizedPoints <= 0) {
    return Number.NaN;
  }

  return normalizedPrice / normalizedPoints;
}

export { resolvePricePerPoint, resolveWeaponPoints };
