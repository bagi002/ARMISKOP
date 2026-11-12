function mixPoint(left, right, leftWeight) {
  const rightWeight = 1 - leftWeight;
  return [left[0] * leftWeight + right[0] * rightWeight, left[1] * leftWeight + right[1] * rightWeight];
}

const RELAX_PASSES = 2;

// Ublazava cik-cak ivica sestougla; (a + c) je komutativno, pa obrnuti lanac
// daje bit-identican rezultat.
function relaxPoint(previous, point, next) {
  return [(previous[0] + next[0]) * 0.25 + point[0] * 0.5, (previous[1] + next[1]) * 0.25 + point[1] * 0.5];
}

function relaxOpen(points) {
  let current = points;
  for (let pass = 0; pass < RELAX_PASSES && current.length > 2; pass += 1) {
    current = current.map((point, index) => (index === 0 || index === current.length - 1
      ? point
      : relaxPoint(current[index - 1], point, current[index + 1])));
  }
  return current;
}

function relaxClosed(points) {
  let current = points;
  for (let pass = 0; pass < RELAX_PASSES && current.length > 3; pass += 1) {
    const count = current.length;
    current = current.map((point, index) => relaxPoint(current[(index + count - 1) % count], point, current[(index + 1) % count]));
  }
  return current;
}

// Chaikin sa fiksnim krajevima; simetrican je, pa obrnuti lanac daje isti rezultat.
function chaikinOpen(points, iterations) {
  let current = relaxOpen(points);

  for (let iteration = 0; iteration < iterations; iteration += 1) {
    const next = [current[0]];
    for (let index = 0; index < current.length - 1; index += 1) {
      next.push(mixPoint(current[index], current[index + 1], 0.75), mixPoint(current[index + 1], current[index], 0.75));
    }
    next.push(current[current.length - 1]);
    current = next;
  }

  return current;
}

function chaikinClosed(points, iterations) {
  let current = relaxClosed(points);

  for (let iteration = 0; iteration < iterations; iteration += 1) {
    const next = [];
    for (let index = 0; index < current.length; index += 1) {
      const nextPoint = current[(index + 1) % current.length];
      next.push(mixPoint(current[index], nextPoint, 0.75), mixPoint(nextPoint, current[index], 0.75));
    }
    current = next;
  }

  return current;
}

// Petlja se deli na lance izmedju cvorova gde se menja sused; cvorovi ostaju
// fiksni da bi susedne drzave delile identicnu liniju.
function smoothLoop(points, others, iterations) {
  if (iterations <= 0) return points;
  const count = points.length;
  const junctions = [];

  for (let index = 0; index < count; index += 1) {
    if (others[(index + count - 1) % count] !== others[index]) junctions.push(index);
  }

  if (junctions.length === 0) return chaikinClosed(points, iterations);

  const result = [];
  for (let chainIndex = 0; chainIndex < junctions.length; chainIndex += 1) {
    const start = junctions[chainIndex];
    const end = junctions[(chainIndex + 1) % junctions.length];
    const chain = [];
    let index = start;
    do {
      chain.push(points[index]);
      index = (index + 1) % count;
    } while (index !== end);
    chain.push(points[end]);
    const smoothed = chaikinOpen(chain, iterations);
    result.push(...smoothed.slice(0, -1));
  }

  return result;
}

export { chaikinOpen, smoothLoop };
