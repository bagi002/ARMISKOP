import { scrollToElement } from './scrollToElement.js';

function restoreRegistryRow(row) {
  if (!row) return;
  const { activeElement, body } = row.ownerDocument;
  if (!activeElement?.isConnected || activeElement === body) row.focus({ preventScroll: true });
  scrollToElement(row, { block: 'nearest', inline: 'nearest' });
}

export { restoreRegistryRow };
