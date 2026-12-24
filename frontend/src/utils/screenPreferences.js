// Izbori iz Podešavanja koji se pamte na računaru (REQ-SW-1456): veličina teksta i otvaranje Hronike poslije poteza.
// Nepoznat ili oštećen zapis vraća prvu vrijednost, a izbor važi i kad localStorage nije dostupan.
function createChoice({ storageKey, values, onChange = () => {} }) {
  const normalize = (value) => (values.includes(value) ? value : values[0]);
  const listeners = new Set();
  let active = values[0];
  const set = (value) => {
    active = normalize(value);
    onChange(active);
    listeners.forEach((listener) => listener(active));
    return active;
  };
  return {
    values,
    get: () => active,
    apply(value) {
      const next = set(value);
      try {
        globalThis.localStorage?.setItem(storageKey, next);
      } catch {
        // Bez pamćenja izbor važi do zatvaranja igre.
      }
      return next;
    },
    install() {
      let stored = null;
      try {
        stored = globalThis.localStorage?.getItem(storageKey);
      } catch {
        // Čitanje nije dozvoljeno: ostaje podrazumijevano.
      }
      return set(stored);
    },
    next: () => values[(values.indexOf(active) + 1) % values.length],
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }
  };
}

// Množilac slova je u text-size.css, pod :root[data-text-size='large'].
const textSize = createChoice({
  storageKey: 'armiskop.textSize', values: ['normal', 'large'],
  onChange: (value) => { if (globalThis.document?.documentElement?.dataset) document.documentElement.dataset.textSize = value; }
});
const chronicleOpening = createChoice({ storageKey: 'armiskop.chronicleOpening', values: ['open', 'notice'] });
// Oznake velikih događaja na grafikonu Statistike (REQ-SW-1459).
const statisticsEventMarks = createChoice({ storageKey: 'armiskop.statisticsEvents', values: ['on', 'off'] });

function installScreenPreferences() {
  textSize.install();
  chronicleOpening.install();
  statisticsEventMarks.install();
}

export { chronicleOpening, createChoice, installScreenPreferences, statisticsEventMarks, textSize };
