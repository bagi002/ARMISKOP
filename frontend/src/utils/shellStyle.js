// Stil okvira igre (REQ-SW-1285). Ekran koji radi u Komandnom stolu objavi svoj stil, pa i gornja traka dobije isti
// izgled, a lijevi meni ustupi mjesto. Brojač umjesto zastavice: pri prelasku između dva takva ekrana okvir ne trepne.
let publishers = 0;
const listeners = new Set();

function notify() {
  listeners.forEach((listener) => listener());
}

function publishDeskShell() {
  publishers += 1;
  notify();
  return () => {
    publishers -= 1;
    notify();
  };
}

const isDeskShell = () => publishers > 0;

function subscribeShellStyle(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export { isDeskShell, publishDeskShell, subscribeShellStyle };
