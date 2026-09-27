const GDP_FORMAT = { minimumFractionDigits: 2, maximumFractionDigits: 2 };

// BDP po stanovniku je reda velicine nekoliko EUR, pa se prikazuje sa dve decimale.
function formatGdpPerCapita(value) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return '-';
  return `${Number(value).toLocaleString('sr-RS', GDP_FORMAT)} EUR`;
}

export { formatGdpPerCapita };
