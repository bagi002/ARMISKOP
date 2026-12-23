// Geometrija novinskih grafikona (REQ-SW-1381): jedna serija mastilom, bez legende, sa vrijednošću na kraju.
const WIDTH = 100;
const HEIGHT = 100;
const HEADROOM = 0.12;

function formatChartValue(value, unit) {
  const digits = unit === '%' || unit === 'indeks' || Math.abs(value) < 100 ? 1 : 0;
  const text = Math.abs(value) >= 1e6
    ? `${(value / 1e6).toLocaleString('sr-Latn', { maximumFractionDigits: 1 })} mil.`
    : value.toLocaleString('sr-Latn', { maximumFractionDigits: digits });
  return unit === '%' ? `${text}%` : text;
}

// Osa počinje od nule samo kad je promjena velika prema vrijednosti; inače se raspon ispisuje uz osu.
function lineGeometry(points) {
  const values = points.map((point) => point.value);
  const low = Math.min(...values);
  const high = Math.max(...values);
  const pad = (high - low || Math.abs(high) || 1) * HEADROOM;
  const base = low >= 0 && low < (high - low) * 1.5 ? 0 : low - pad;
  const top = high + pad;
  const at = (point, index) => ({
    ...point,
    x: points.length > 1 ? (index / (points.length - 1)) * WIDTH : WIDTH / 2,
    y: HEIGHT - ((point.value - base) / (top - base || 1)) * HEIGHT
  });
  const marks = points.map(at);
  const line = marks.map((mark, index) => `${index ? 'L' : 'M'}${mark.x.toFixed(2)} ${mark.y.toFixed(2)}`).join('');
  return { marks, line, area: `${line}L${WIDTH} ${HEIGHT}L0 ${HEIGHT}Z`, startsAtZero: base === 0, low, high };
}

function barShares(rows) {
  const top = Math.max(...rows.map((row) => row.value), 0) || 1;
  return rows.map((row) => ({ ...row, share: Math.max(0.01, row.value / top) }));
}

export { barShares, formatChartValue, lineGeometry };
