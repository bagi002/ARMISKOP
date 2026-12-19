// Stavke ekrana Podešavanja (REQ-SW-959): vrijednost je u natpisu, detalj kaže šta Enter radi.
const THEME_LABELS = Object.freeze({ standard: 'Standardna', pink: 'Roza' });
const MOTION_LABELS = Object.freeze({ full: 'Puno', reduced: 'Smanjeno' });

function buildSettingsItems({ theme, motion }) {
  return [
    { key: 'theme', label: `Tema: ${THEME_LABELS[theme] ?? theme}`, detail: 'Enter mijenja temu' },
    {
      key: 'motion',
      label: `Kretanje: ${MOTION_LABELS[motion] ?? MOTION_LABELS.full}`,
      detail: motion === 'reduced' ? 'Animacije su ugašene · Enter ih vraća' : 'Enter gasi animacije i prelaze'
    },
    { key: 'back', label: 'Nazad', detail: 'Prethodni meni' }
  ];
}

export { buildSettingsItems };
