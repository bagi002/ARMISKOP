// 1 univerzitet, 2-4 univerziteta, 5+ univerziteta; 21 univerzitet (REQ-SW-1479).
function universityCountLabel(count) {
  return `${count} ${count % 10 === 1 && count % 100 !== 11 ? 'univerzitet' : 'univerziteta'}`;
}

export { universityCountLabel };
