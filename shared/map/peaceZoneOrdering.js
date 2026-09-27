// Celije zone poredjane od granice zvanicne drzave ka dubini (visestruka pretraga
// od celija koje granice sa teritorijom koju zvanicna drzava drzi). Celije bez
// veze sa zvanicnom drzavom idu na kraj, uz stabilan redosled po indeksu.
function orderLocalsFromOwner({ neighbors, holders, locals, ownerStateId }) {
  const inZone = new Set(locals);
  const distance = new Map();
  const queue = [];
  locals.forEach((local) => {
    for (let direction = 0; direction < 6; direction += 1) {
      const neighbor = neighbors[local * 6 + direction];
      if (neighbor >= 0 && !inZone.has(neighbor) && holders[neighbor] === ownerStateId) {
        distance.set(local, 0);
        queue.push(local);
        return;
      }
    }
  });
  for (let head = 0; head < queue.length; head += 1) {
    const local = queue[head];
    for (let direction = 0; direction < 6; direction += 1) {
      const neighbor = neighbors[local * 6 + direction];
      if (neighbor >= 0 && inZone.has(neighbor) && !distance.has(neighbor)) {
        distance.set(neighbor, distance.get(local) + 1);
        queue.push(neighbor);
      }
    }
  }
  return [...locals].sort((left, right) => (distance.get(left) ?? Infinity) - (distance.get(right) ?? Infinity) || left - right);
}

// Raspodela celobrojnog ukupnog broja srazmerno tezinama (metod najveceg ostatka);
// nijedan deo ne prelazi svoju tezinu, zbir je min(ukupno, zbir tezina).
function allocateLargestRemainder(total, weights) {
  const sum = weights.reduce((accumulator, weight) => accumulator + weight, 0);
  const target = Math.min(total, sum);
  if (sum === 0 || target === 0) return weights.map(() => 0);
  const raw = weights.map((weight) => (target * weight) / sum);
  const counts = raw.map(Math.floor);
  let rest = target - counts.reduce((accumulator, count) => accumulator + count, 0);
  const order = raw.map((value, index) => ({ index, remainder: value - Math.floor(value) }))
    .sort((left, right) => right.remainder - left.remainder || left.index - right.index);
  for (const { index } of order) {
    if (rest === 0) break;
    if (counts[index] < weights[index]) {
      counts[index] += 1;
      rest -= 1;
    }
  }
  return counts;
}

export { allocateLargestRemainder, orderLocalsFromOwner };
