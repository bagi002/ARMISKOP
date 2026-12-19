// Stavke ekrana Podešavanja (REQ-SW-959): vrijednost je u natpisu, detalj kaže šta Enter radi.
// Prečice (REQ-SW-1091): jednim tasterom, uz Shift ili isključene; Enter prelazi na sljedeći izbor.
const THEME_LABELS = Object.freeze({ standard: 'Standardna', pink: 'Roza' });
const MOTION_LABELS = Object.freeze({ full: 'Puno', reduced: 'Smanjeno' });
const SHORTCUT_LABELS = Object.freeze({ single: 'Jednim tasterom', shift: 'Uz Shift', off: 'Isključene' });
const SHORTCUT_DETAILS = Object.freeze({
  single: '1–9 i M u partiji · Enter traži Shift',
  shift: 'Shift+1–9 i Shift+M · Enter ih isključuje',
  off: 'Rade Esc, Enter i dugmad · Enter ih vraća'
});

function buildSettingsItems({ theme, motion, shortcuts = 'single' }) {
  return [
    { key: 'theme', label: `Tema: ${THEME_LABELS[theme] ?? theme}`, detail: 'Enter mijenja temu' },
    {
      key: 'motion',
      label: `Kretanje: ${MOTION_LABELS[motion] ?? MOTION_LABELS.full}`,
      detail: motion === 'reduced' ? 'Animacije su ugašene · Enter ih vraća' : 'Enter gasi animacije i prelaze'
    },
    {
      key: 'shortcuts',
      label: `Prečice: ${SHORTCUT_LABELS[shortcuts] ?? SHORTCUT_LABELS.single}`,
      detail: SHORTCUT_DETAILS[shortcuts] ?? SHORTCUT_DETAILS.single
    },
    { key: 'back', label: 'Nazad', detail: 'Prethodni meni' }
  ];
}

export { buildSettingsItems };
