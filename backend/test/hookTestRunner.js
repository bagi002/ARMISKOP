import { React } from './frontendRenderHarness.js';

// Pokreće hook ili komponentu sa stanjem i efektima bez pregledača: React 18 poziva hookove kroz tekući "dispatcher",
// pa ga test zamijeni svojim. `context` je vrijednost koju dobija svaki useContext.
const { ReactCurrentDispatcher } = React.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED;
const isSame = (before, after) => Boolean(before && after) && before.every((value, index) => Object.is(value, after[index]));

function runHooks(callback, { context = null } = {}) {
  const slots = [];
  let index = 0;
  let isRendering = false;
  let isDirty = false;
  let isMounted = true;
  const runner = { result: undefined, render, unmount };

  const slot = (create) => {
    const position = index++;
    slots[position] ??= create();
    return slots[position];
  };
  const memo = (create, deps) => {
    const entry = slot(() => ({}));
    if (!isSame(entry.deps, deps)) Object.assign(entry, { value: create(), deps });
    return entry.value;
  };
  const dispatcher = {
    useContext: () => context,
    useRef: (initial) => slot(() => ({ current: initial })),
    useMemo: memo,
    useCallback: (fn, deps) => memo(() => fn, deps),
    useState: (initial) => {
      const entry = slot(() => {
        const created = { value: typeof initial === 'function' ? initial() : initial };
        created.set = (next) => {
          const value = typeof next === 'function' ? next(created.value) : next;
          if (!isMounted || Object.is(value, created.value)) return;
          created.value = value;
          isDirty = true;
          if (!isRendering) render();
        };
        return created;
      });
      return [entry.value, entry.set];
    },
    useEffect: (effect, deps) => {
      const entry = slot(() => ({ isEffect: true }));
      entry.isPending = !isSame(entry.deps, deps);
      Object.assign(entry, { effect, deps });
    }
  };

  function render(next = callback) {
    callback = next;
    isRendering = true;
    do {
      isDirty = false;
      index = 0;
      const previous = ReactCurrentDispatcher.current;
      ReactCurrentDispatcher.current = dispatcher;
      try {
        runner.result = callback();
      } finally {
        ReactCurrentDispatcher.current = previous;
      }
      const pending = slots.filter((entry) => entry.isEffect && entry.isPending);
      pending.forEach((entry) => entry.cleanup?.());
      pending.forEach((entry) => {
        entry.isPending = false;
        entry.cleanup = entry.effect();
      });
    } while (isDirty);
    isRendering = false;
  }

  function unmount() {
    isMounted = false;
    slots.forEach((entry) => entry.isEffect && entry.cleanup?.());
  }

  render();
  return runner;
}

// Zahtjevi na koje test sam odgovara: svaki poziv ostaje u `calls` dok se ne pozove resolve ili reject.
function createRequestLog() {
  const calls = [];
  const request = (key, { signal } = {}) => new Promise((resolve, reject) => {
    calls.push({ key, signal, resolve, reject });
  });
  return { calls, request };
}

// Pušta da se izvrše sva obećanja koja su već spremna.
const settle = () => new Promise((resolve) => { setImmediate(resolve); });

export { createRequestLog, runHooks, settle };
