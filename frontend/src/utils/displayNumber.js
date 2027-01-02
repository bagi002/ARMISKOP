function resolveRoundedInteger(value) {
  const numericValue = Number(value ?? 0);

  if (!Number.isFinite(numericValue)) {
    return 0;
  }

  // Math.round(-0.2) je -0 i ispisuje se kao „-0“.
  return Math.round(numericValue) || 0;
}

function formatRoundedNumber(value, locale = 'sr-RS') {
  return resolveRoundedInteger(value).toLocaleString(locale);
}

function formatRoundedCurrency(value, currencyLabel = 'EUR', locale = 'sr-RS') {
  return `${formatRoundedNumber(value, locale)} ${currencyLabel}`;
}

export { formatRoundedCurrency, formatRoundedNumber, resolveRoundedInteger };
