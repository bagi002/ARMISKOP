import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../../..');

// REQ-SW-502: bocni panel i modali vojske ne smiju zakljucati pod-kartice / UI.

test('izabrana jedinica je stalni panel pored rasporeda, bez backdropa koji blokira UI (REQ-SW-957)', () => {
  const view = readFileSync(join(root, 'frontend/src/components/army/ArmyStructureView.jsx'), 'utf8');
  const panel = readFileSync(join(root, 'frontend/src/components/army/ArmySelectedUnitPanel.jsx'), 'utf8');
  assert.match(view, /<ArmySelectedUnitPanel/);
  assert.doesNotMatch(view, /GameModal|ArmyNodePopup/);
  assert.match(panel, /<aside/);
  assert.match(panel, /ArmyNodeHeader/);
});

test('bocni GameModal backdrop ne gutuje klikove po stranici', () => {
  const css = readFileSync(join(root, 'frontend/src/styles/ui-kit-overlay.css'), 'utf8');
  assert.match(css, /\.ui-modal-backdrop\.is-side[\s\S]*pointer-events:\s*none/);
  assert.match(css, /\.ui-modal\.size-side[\s\S]*pointer-events:\s*auto/);
});

test('modali vojske zadrzavaju onClose tokom cuvanja', () => {
  const files = [
    'frontend/src/components/ArmyGroupEditorModal.jsx',
    'frontend/src/components/ArmyWeaponTransferModal.jsx',
    'frontend/src/components/ArmyWeaponStackModal.jsx',
    'frontend/src/components/ArmyWeaponModernizeModal.jsx',
    'frontend/src/components/ArmyWeaponRetireModal.jsx',
    'frontend/src/components/ArmyGroupConvertModal.jsx'
  ];
  for (const file of files) {
    const source = readFileSync(join(root, file), 'utf8');
    assert.doesNotMatch(source, /onClose=\{(?:isSaving|flow\.isBusy) \? undefined/, file);
  }
});

test('useDragScroll ignorise interactive elemente i cisti pointer na window', () => {
  const source = readFileSync(join(root, 'frontend/src/hooks/useDragScroll.js'), 'utf8');
  assert.match(source, /INTERACTIVE_SELECTOR/);
  assert.match(source, /data-army-drag-source/);
  assert.match(source, /window\.addEventListener\('pointerup'/);
  assert.match(source, /window\.addEventListener\('pointercancel'/);
  assert.match(source, /window\.addEventListener\('blur'/);
  assert.match(source, /onLostPointerCapture/);
  assert.doesNotMatch(source, /onPointerLeave/);
});
