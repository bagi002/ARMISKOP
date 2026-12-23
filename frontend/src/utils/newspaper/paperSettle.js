// Popuna kolona do dna strane (REQ-SW-1379): slika ili grafikon u većoj praznini, zatim veće slike, pa razmaci.
const MIN_FILLER = 168;
const PICTURE_GROWTH = 0.4;
const MAX_GAP = 26;

function tailOf(items, column) {
  return items.filter((item) => item.span === 1 && item.column === column).sort((a, b) => a.y - b.y);
}

function columnBottom(items, column) {
  return items.reduce((bottom, item) => (item.column <= column && column < item.column + item.span
    ? Math.max(bottom, item.y + item.height) : bottom), 0);
}

function addFillers(items, column, height, takeFiller) {
  let bottom = columnBottom(items, column);
  while (height - bottom >= MIN_FILLER) {
    const filler = takeFiller(height - bottom);
    if (!filler) return;
    items.push({ block: filler.block, column, span: 1, y: bottom, height: filler.height, growth: filler.growth ?? 0, isFiller: true });
    bottom += filler.height;
  }
}

function growPictures(tail, free, pictureOf) {
  let left = free;
  for (const item of tail) {
    const picture = pictureOf(item.block);
    if (left <= 0) break;
    if (!picture) continue;
    const growth = Math.min(left, Math.round(picture * PICTURE_GROWTH));
    item.growth = (item.growth ?? 0) + growth;
    item.height += growth;
    left -= growth;
    tail.filter((other) => other.y > item.y).forEach((other) => { other.y += growth; });
  }
  return left;
}

function spreadGaps(tail, free) {
  const movable = tail.filter((item) => item.y > 0);
  if (!movable.length || free <= 0) return;
  const gap = Math.min(MAX_GAP, free / movable.length);
  movable.forEach((item, index) => { item.y += Math.round(gap * (index + 1)); });
}

// Praznina ispod širokog članka u svim njegovim kolonama ide u njegovu sliku; ono što je ispod njega spušta se za isto.
function growWide(items, height, pictureOf) {
  items.filter((item) => item.span > 1).forEach((item) => {
    const covered = Array.from({ length: item.span }, (_, index) => item.column + index);
    const free = covered.map((column) => height - columnBottom(items, column));
    const growth = Math.min(...free, Math.round(pictureOf(item.block) * PICTURE_GROWTH) - (item.growth ?? 0));
    if (growth <= 0 || Math.max(...free) >= MIN_FILLER) return;
    item.growth = (item.growth ?? 0) + growth;
    item.height += growth;
    items.filter((other) => other !== item && other.y >= item.y + item.height - growth && other.column < item.column + item.span && item.column < other.column + other.span)
      .forEach((other) => { other.y += growth; });
  });
}

// `takeFiller(free)` vraća { block, height, growth } ili null; `pictureOf(block)` visinu slike koja smije da raste.
function settleColumns(zone, { columns, height, takeFiller = () => null, pictureOf = () => 0 }) {
  growWide(zone.items, height, pictureOf);
  for (let column = 0; column < columns; column += 1) {
    addFillers(zone.items, column, height, takeFiller);
    const tail = tailOf(zone.items, column);
    const free = height - columnBottom(zone.items, column);
    if (free > 0) spreadGaps(tail, growPictures(tail, free, pictureOf));
  }
  return { ...zone, height };
}

// Linija između kolona ide od dna posljednjeg širokog bloka koji je prelazi do dna zone.
function columnRules(items, columns, height) {
  return Array.from({ length: Math.max(0, columns - 1) }, (_, gutter) => {
    const top = items.reduce((max, item) => (item.span > 1 && item.column <= gutter && gutter + 1 < item.column + item.span
      ? Math.max(max, item.y + item.height) : max), 0);
    return { gutter, top, height: height - top };
  }).filter((rule) => rule.height > 24);
}

export { MIN_FILLER, columnRules, settleColumns };
