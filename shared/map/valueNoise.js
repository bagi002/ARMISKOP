// Value noise samo sa celobrojnim hesiranjem i aritmetikom, bez trigonometrije,
// da bi rezultat bio identican u pregledacu i u Node-u.
function hashLattice(ix, iy, seed) {
  let hash = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(seed, 1442695041);
  hash = Math.imul(hash ^ (hash >>> 13), 1274126177);
  hash ^= hash >>> 16;
  return (hash >>> 0) / 4294967296;
}

function smoothStep(value) {
  return value * value * (3 - 2 * value);
}

function valueNoise(x, y, seed) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = smoothStep(x - ix);
  const fy = smoothStep(y - iy);
  const topLeft = hashLattice(ix, iy, seed);
  const topRight = hashLattice(ix + 1, iy, seed);
  const bottomLeft = hashLattice(ix, iy + 1, seed);
  const bottomRight = hashLattice(ix + 1, iy + 1, seed);
  const top = topLeft + (topRight - topLeft) * fx;
  const bottom = bottomLeft + (bottomRight - bottomLeft) * fx;
  return top + (bottom - top) * fy;
}

function fractalNoise(x, y, seed, octaves = 4) {
  let amplitude = 1;
  let frequency = 1;
  let total = 0;
  let normalization = 0;

  for (let octave = 0; octave < octaves; octave += 1) {
    total += valueNoise(x * frequency, y * frequency, seed + octave * 1013) * amplitude;
    normalization += amplitude;
    amplitude *= 0.5;
    frequency *= 2;
  }

  return total / normalization;
}

export { fractalNoise, valueNoise };
