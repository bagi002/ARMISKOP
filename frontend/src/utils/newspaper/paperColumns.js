// Slaganje blokova u kolone jedne zone lista (REQ-SW-1379). Čiste funkcije nad izmjerenim visinama.
const EVEN = 2;
const HEIGHT_STEP = 10;

function spanTop(bottoms, column, span) {
  return Math.max(...bottoms.slice(column, column + span));
}

function isEven(bottoms, column, span) {
  const covered = bottoms.slice(column, column + span);
  return Math.max(...covered) - Math.min(...covered) <= EVEN;
}

// Mjesto bloka: najniža zauzetost; široki blok ne ostavlja rupu iznad sebe. `fromRight` mijenja stranu istaknutog članka.
function findPlace(bottoms, span, height, limit, { pinned, fromRight }) {
  const last = bottoms.length - span;
  const columns = pinned === 'last' ? [last] : Array.from({ length: last + 1 }, (_, index) => (fromRight ? last - index : index));
  let best = null;
  for (const column of columns) {
    const top = spanTop(bottoms, column, span);
    if (top + height > limit || (span > 1 && !isEven(bottoms, column, span))) continue;
    if (!best || top < best.top) best = { column, top };
  }
  return best;
}

function put(items, bottoms, block, place, span, height) {
  items.push({ block, column: place.column, span, y: place.top, height });
  for (let column = place.column; column < place.column + span; column += 1) bottoms[column] = place.top + height;
}

// Članci po važnosti: kad jedan ne staje, traži se sljedeći koji staje, pa kolone ostaju pune.
function packMosaic(blocks, { columns, limit, heightOf, fromRight = false }) {
  const bottoms = new Array(columns).fill(0);
  const items = [];
  const rest = [];
  blocks.forEach((block) => {
    const span = Math.min(block.span ?? 1, columns);
    const height = heightOf(block);
    const place = findPlace(bottoms, span, height, limit, { pinned: block.pinned, fromRight: fromRight && span > 1 });
    if (place) put(items, bottoms, block, place, span, height);
    else rest.push(block);
  });
  return { items, rest, bottoms };
}

// Tekst koji teče: kolona se puni do dna pa prelazi u sljedeću, a naslov odjeljka ne ostaje sam na dnu.
function packFlow(blocks, { columns, limit, heightOf }) {
  const bottoms = new Array(columns).fill(0);
  const items = [];
  let column = 0;
  for (let index = 0; index < blocks.length; index += 1) {
    const block = blocks[index];
    const height = heightOf(block);
    const following = block.keepWithNext && blocks[index + 1] ? heightOf(blocks[index + 1]) : 0;
    while (column < columns && bottoms[column] > 0 && bottoms[column] + height + following > limit) column += 1;
    if (column >= columns || (bottoms[column] === 0 && height > limit)) return { items, rest: blocks.slice(index), bottoms };
    put(items, bottoms, block, { column, top: bottoms[column] }, 1, height);
  }
  return { items, rest: [], bottoms };
}

function packBlocks(blocks, options) {
  return options.mode === 'flow' ? packFlow(blocks, options) : packMosaic(blocks, options);
}

// Najmanja visina na kojoj sve staje, da rubrika završi poravnatim kolonama i ostavi mjesto sljedećoj.
function packBalanced(blocks, options) {
  const full = packBlocks(blocks, options);
  if (full.rest.length || !blocks.length) return { ...full, height: options.limit };
  const area = blocks.reduce((sum, block) => sum + options.heightOf(block) * Math.min(block.span ?? 1, options.columns), 0);
  const tallest = Math.max(...blocks.map(options.heightOf));
  for (let limit = Math.max(tallest, Math.floor(area / options.columns)); limit < options.limit; limit += HEIGHT_STEP) {
    const packed = packBlocks(blocks, { ...options, limit });
    if (!packed.rest.length) return { ...packed, height: Math.max(...packed.bottoms) };
  }
  return { ...full, height: Math.max(...full.bottoms) };
}

export { packBalanced, packBlocks };
