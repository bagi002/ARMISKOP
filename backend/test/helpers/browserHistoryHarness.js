import { createRequire } from 'node:module';

// Pravi React (react-dom/client, StrictMode) i pravi BrowserRouter nad lažnim prozorom, bez pregledača i bez pokretanja
// aplikacije. Komponente u testu vraćaju null, pa je od DOM-a potreban samo korijen. Historija radi kao u pregledaču:
// go() je odložen, push briše unose za Naprijed, a slušaoci rade redom prijave (u Chromeu `capture` na window-u to ne mijenja).
const requireFrontend = createRequire(new URL('../../../frontend/package.json', import.meta.url));

function createFakeWindow(entries, at = entries.length - 1) {
  const stack = entries.map((url, index) => ({ url, state: { usr: null, key: `k${index}`, idx: index } }));
  let position = at;
  const listeners = [];
  const resolveUrl = (url) => new URL(url, `http://igra.test${stack[position].url}`);
  const toPath = (url) => { const next = resolveUrl(url); return `${next.pathname}${next.search}${next.hash}`; };
  const win = {
    // React pri svakom upisu provjerava fokus u okvirima.
    HTMLIFrameElement: class {},
    addEventListener(type, handler) { listeners.push({ type, handler }); },
    removeEventListener(type, handler) {
      const found = listeners.findIndex((entry) => entry.type === type && entry.handler === handler);
      if (found >= 0) listeners.splice(found, 1);
    },
    dispatch(type) {
      let isStopped = false;
      const event = { type, stopImmediatePropagation() { isStopped = true; } };
      for (const entry of listeners.filter((item) => item.type === type)) {
        if (isStopped) break;
        entry.handler(event);
      }
    },
    location: {
      get href() { return resolveUrl(stack[position].url).href; },
      get origin() { return 'http://igra.test'; },
      get pathname() { return resolveUrl(stack[position].url).pathname; },
      get search() { return resolveUrl(stack[position].url).search; },
      get hash() { return resolveUrl(stack[position].url).hash; }
    },
    history: {
      get state() { return stack[position].state; },
      get length() { return stack.length; },
      pushState(state, _title, url) { const path = toPath(url); stack.splice(position + 1); stack.push({ url: path, state }); position += 1; },
      replaceState(state, _title, url) { stack[position] = { url: url ? toPath(url) : stack[position].url, state }; },
      go(delta) {
        setTimeout(() => {
          const next = position + delta;
          if (!delta || next < 0 || next >= stack.length) return;
          position = next;
          win.dispatch('popstate');
        }, 0);
      }
    },
    urls: () => stack.map((entry) => entry.url)
  };
  return win;
}

const settle = () => new Promise((resolve) => { setTimeout(resolve, 30); });

async function mountInBrowserRouter(win, element) {
  const previous = {};
  const globals = { window: win, history: win.history, addEventListener: win.addEventListener, removeEventListener: win.removeEventListener };
  for (const [key, value] of Object.entries(globals)) {
    previous[key] = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
  }
  const React = requireFrontend('react');
  const { createRoot } = requireFrontend('react-dom/client');
  const { BrowserRouter } = requireFrontend('react-router-dom');
  const container = { nodeType: 1, nodeName: 'DIV', tagName: 'DIV', namespaceURI: 'http://www.w3.org/1999/xhtml', textContent: '', addEventListener() {}, removeEventListener() {} };
  container.ownerDocument = { nodeType: 9, addEventListener() {}, removeEventListener() {} };
  const root = createRoot(container);
  root.render(React.createElement(React.StrictMode, null,
    React.createElement(BrowserRouter, { window: win, future: { v7_startTransition: true, v7_relativeSplatPath: true } }, element)));
  await settle();
  return async () => {
    root.unmount();
    await settle();
    for (const [key, descriptor] of Object.entries(previous)) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  };
}

export { createFakeWindow, mountInBrowserRouter, requireFrontend, settle };
