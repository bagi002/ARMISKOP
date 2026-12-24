// Stavke ekrana Podešavanja (REQ-SW-959): vrijednost je u natpisu, detalj kaže šta Enter radi.
// Igra ima jedan stil (Komandni sto); biraju se paleta boja, veličina teksta i otvaranje Hronike (REQ-SW-1456). Prečice (REQ-SW-1091): jednim tasterom, uz Shift
// ili isključene; Enter prelazi na sljedeći izbor. Muzika (REQ-SW-1429) postoji samo kad igra ima numere.
const PALETTE_LABELS = Object.freeze({ standard: 'Standardne', pink: 'Roza' });
const SHORTCUT_LABELS = Object.freeze({ single: 'Jednim tasterom', shift: 'Uz Shift', off: 'Isključene' });
const SHORTCUT_DETAILS = Object.freeze({
  single: '1–9 i M u partiji · Enter traži Shift',
  shift: 'Shift+1–9 i Shift+M · Enter ih isključuje',
  off: 'Rade Esc, Enter i dugmad · Enter ih vraća'
});

const TEXT_SIZE_LABELS = Object.freeze({ normal: 'Normalna', large: 'Veća' });
const CHRONICLE_LABELS = Object.freeze({ open: 'Otvori sama', notice: 'Samo obavijesti' });

function buildSettingsItems({ theme, textSize = 'normal', chronicle = 'open', shortcuts = 'single', volume = 50, music = null }) {
  return [
    { key: 'theme', label: `Boje: ${PALETTE_LABELS[theme] ?? PALETTE_LABELS.standard}`, detail: 'Enter mijenja paletu boja' },
    {
      key: 'text-size', label: `Veličina teksta: ${TEXT_SIZE_LABELS[textSize] ?? TEXT_SIZE_LABELS.normal}`,
      detail: textSize === 'large' ? 'Enter vraća normalna slova' : 'Enter povećava slova u cijeloj igri'
    },
    {
      key: 'chronicle', label: `Hronika poslije poteza: ${CHRONICLE_LABELS[chronicle] ?? CHRONICLE_LABELS.open}`,
      detail: chronicle === 'notice' ? 'Stiže obavještenje sa vezom · Enter je opet otvara samu' : 'Novine se otvore same · Enter ostavlja samo obavještenje'
    },
    {
      key: 'shortcuts',
      label: `Prečice: ${SHORTCUT_LABELS[shortcuts] ?? SHORTCUT_LABELS.single}`,
      detail: SHORTCUT_DETAILS[shortcuts] ?? SHORTCUT_DETAILS.single
    },
    {
      key: 'sound', label: `Zvuk: ${volume ? volume : 'Isključen'}`,
      detail: `← → mijenja jačinu · Enter ga ${volume ? 'isključuje' : 'uključuje'}`,
      range: { min: 0, max: 100, step: 10, value: volume, text: volume ? `${volume} od 100` : 'isključen' }
    },
    ...(music?.isAvailable ? [
      {
        key: 'music', label: `Muzika: ${music.volume ? music.volume : 'Isključena'}`,
        detail: `← → mijenja jačinu · Enter je ${music.volume ? 'isključuje' : 'uključuje'}`,
        range: { min: 0, max: 100, step: 10, value: music.volume, text: music.volume ? `${music.volume} od 100` : 'isključena' }
      },
      { key: 'next-track', label: 'Sljedeća numera', detail: music.volume && music.title ? `Svira: ${[music.title, music.author].filter(Boolean).join(' · ')}` : 'Muzika ne svira', disabled: !music.volume }
    ] : []),
    { key: 'back', label: 'Nazad', detail: 'Prethodni meni' }
  ];
}

export { buildSettingsItems };
