// Zaštita nesačuvanog rada od Nazad i Naprijed pregledača (REQ-SW-1201). BrowserRouter nema `useBlocker`, pa se
// `popstate` hvata prije njega: ruter ne sazna za korak, ekran ostaje montiran, a historija se vraća na isti unos
// (`history.state.idx` koji upisuje ruter), bez novih unosa i bez gubitka unosa za Naprijed.
let active = null;

function handlePopState(event) {
  if (!active) return;
  const { history, home, isBlocked, onBlocked } = active;
  const index = history.state?.idx;
  // Povratak na ovaj ekran: ruter nije ni saznao da smo otišli.
  if (index === home) {
    event.stopImmediatePropagation();
    return;
  }
  if (active.isAllowed) {
    active.isAllowed = false;
    return;
  }
  if (!isBlocked()) return;
  event.stopImmediatePropagation();
  // Unos bez indeksa nije napravio ruter (npr. ručno dopisan #): stranica je ista, nema šta da se vraća.
  if (!Number.isInteger(index) || !Number.isInteger(home)) return;
  history.go(home - index);
  onBlocked(index - home);
}

// Mora se pozvati prije prvog iscrtavanja: slušaoci na window-u rade redom prijave (`capture` to ne mijenja),
// pa zaštita prijavljena poslije rutera ne bi mogla da ga zaustavi.
function installHistoryExitGuard(target = globalThis) {
  target.addEventListener('popstate', handlePopState);
}

// Ekran koji čuva nesačuvan rad; istovremeno postoji najviše jedan.
function armHistoryExitGuard({ isBlocked, onBlocked, history = globalThis.history }) {
  const entry = { history, home: history.state?.idx, isBlocked, onBlocked, isAllowed: false };
  active = entry;
  return {
    leave(delta) {
      entry.isAllowed = true;
      history.go(delta);
    },
    dispose() {
      if (active === entry) active = null;
    }
  };
}

export { armHistoryExitGuard, installHistoryExitGuard };
