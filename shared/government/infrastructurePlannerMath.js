// Cijena poena infrastrukture (REQ-SW-313), ista za ručno ulaganje, ministra i njegovu ponudu premijeru.
function baseCost(city) {
  return 0.1 * Math.max(1000, Number(city.population) || 0) * (Number(city.costFactor) || 1);
}

function pointsCost(city, points) {
  const level = city.infrastructure;
  return baseCost(city) * (points + (points * level + (points * (points - 1)) / 2) / 100);
}

// Najvise poena za zadati iznos (inverz kvadratne cene).
function affordablePoints(city, amount) {
  if (amount <= 0) return 0;
  const base = baseCost(city);
  const a = base / 200;
  const b = base * (1 + (city.infrastructure - 0.5) / 100);
  return Math.max(0, (-b + Math.sqrt(b * b + 4 * a * amount)) / (2 * a));
}

export { affordablePoints, baseCost, pointsCost };
