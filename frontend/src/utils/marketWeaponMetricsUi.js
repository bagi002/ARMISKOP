function resolveWeaponPoints(stats) {
  const attack = Number(stats?.attack);
  const defense = Number(stats?.defense);
  const health = Number(stats?.health);

  if (!Number.isFinite(attack) || !Number.isFinite(defense) || !Number.isFinite(health)) {
    return Number.NaN;
  }

  return (attack + defense + health) / 3;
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
