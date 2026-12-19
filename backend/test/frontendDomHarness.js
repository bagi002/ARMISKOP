// Mali DOM za test ponašanja ekrana (fokus, tastatura, asinhroni odgovori) sa pravim react-dom-om, bez pregledača,
// servera i novih paketa. Podržava samo ono što React i fokus modala traže; izgled i raspored se ovdje ne provjeravaju.
// Mora se uvesti prije react-dom-a, zato globalne vrijednosti postavlja pri učitavanju modula.

class FakeNode extends EventTarget {
  constructor(nodeType, nodeName) {
    super();
    Object.assign(this, { nodeType, nodeName, tagName: nodeName, childNodes: [], parentNode: null });
  }
  get ownerDocument() { return fakeDocument; }
  get firstChild() { return this.childNodes[0] ?? null; }
  get lastChild() { return this.childNodes.at(-1) ?? null; }
  get nextSibling() { return this.parentNode?.childNodes[this.parentNode.childNodes.indexOf(this) + 1] ?? null; }
  get isConnected() { return this === fakeDocument || Boolean(this.parentNode?.isConnected); }
  get textContent() { return this.nodeType === 3 ? this.data : this.childNodes.map((child) => child.textContent).join(''); }
  set textContent(value) {
    [...this.childNodes].forEach((child) => this.removeChild(child));
    if (value !== '') this.appendChild(fakeDocument.createTextNode(value));
  }
  contains(node) { return node === this || Boolean(node?.parentNode && this.contains(node.parentNode)); }
  appendChild(child) { return this.insertBefore(child, null); }
  insertBefore(child, before) {
    child.parentNode?.removeChild(child);
    this.childNodes.splice(before ? this.childNodes.indexOf(before) : this.childNodes.length, 0, child);
    child.parentNode = this;
    return child;
  }
  removeChild(child) {
    // Kao u pregledaču: uklonjen element gubi fokus, a fokus pada na body.
    if (child.contains(fakeDocument.focused)) fakeDocument.focused = null;
    this.childNodes.splice(this.childNodes.indexOf(child), 1);
    child.parentNode = null;
    return child;
  }
  dispatchEvent(event) {
    const path = [];
    for (let node = this; node; node = node.parentNode) path.push(node);
    path.push(globalThis.window);
    let stopped = false;
    Object.defineProperty(event, 'target', { value: this, configurable: true });
    const stop = event.stopPropagation.bind(event);
    event.stopPropagation = () => { stopped = true; stop(); };
    for (const isCapture of [true, false]) {
      for (const node of isCapture ? [...path].reverse() : path) {
        if (stopped) return !event.defaultPrevented;
        Object.defineProperty(event, 'currentTarget', { value: node, configurable: true });
        for (const entry of [...(node.listeners ?? [])]) {
          if (entry.type === event.type && entry.isCapture === isCapture) entry.listener.call(node, event);
        }
      }
    }
    return !event.defaultPrevented;
  }
  addEventListener(type, listener, options) {
    this.listeners ??= [];
    const isCapture = Boolean(typeof options === 'object' ? options?.capture : options);
    if (!this.listeners.some((entry) => entry.type === type && entry.listener === listener && entry.isCapture === isCapture)) this.listeners.push({ type, listener, isCapture });
  }
  removeEventListener(type, listener, options) {
    const isCapture = Boolean(typeof options === 'object' ? options?.capture : options);
    this.listeners = (this.listeners ?? []).filter((entry) => !(entry.type === type && entry.listener === listener && entry.isCapture === isCapture));
  }
}

class FakeElement extends FakeNode {
  constructor(name, namespaceURI = 'http://www.w3.org/1999/xhtml') {
    super(1, name.toUpperCase());
    Object.assign(this, { namespaceURI, attributes: {}, style: { setProperty() {} } });
  }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  setAttributeNS(_namespace, name, value) { this.setAttribute(name, value); }
  removeAttribute(name) { delete this.attributes[name]; }
  getAttribute(name) { return this.attributes[name] ?? null; }
  hasAttribute(name) { return name in this.attributes; }
  focus() { if (this.isConnected && !this.hasAttribute('disabled')) fakeDocument.focused = this; }
  blur() { if (fakeDocument.focused === this) fakeDocument.focused = null; }
  scrollIntoView() {}
  // React čita opcije select-a pri prvom iscrtavanju.
  get options() { return this.querySelectorAll('option'); }
  // Podskup CSS-a: oznaka, .klasa, [atribut], [atribut="v"] i :not(...), odvojeno zarezom.
  matches(selector) {
    return selector.split(',').some((part) => {
      const negated = [];
      const rest = part.trim().replace(/:not\(([^)]*)\)/g, (_match, inner) => { negated.push(inner); return ''; });
      const tokens = rest.match(/^[a-z0-9]+|\.[\w-]+|\[[^\]]+\]/gi) ?? [];
      return tokens.length > 0 && tokens.every((token) => this.matchesToken(token)) && !negated.some((inner) => this.matches(inner));
    });
  }
  matchesToken(token) {
    if (token.startsWith('.')) return (this.attributes.class ?? '').split(/\s+/).includes(token.slice(1));
    if (!token.startsWith('[')) return this.nodeName === token.toUpperCase();
    const [, name, value] = token.match(/^\[([\w-]+)(?:="([^"]*)")?\]$/);
    return this.hasAttribute(name) && (value === undefined || this.attributes[name] === value);
  }
  closest(selector) { return this.matches(selector) ? this : this.parentNode?.closest?.(selector) ?? null; }
  querySelectorAll(selector) {
    return this.childNodes.flatMap((child) => (child.nodeType === 1
      ? [...(child.matches(selector) ? [child] : []), ...child.querySelectorAll(selector)] : []));
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
}

class FakeText extends FakeNode {
  constructor(data) {
    super(3, '#text');
    this.data = String(data);
  }
  get nodeValue() { return this.data; }
  set nodeValue(value) { this.data = String(value); }
}

const fakeDocument = new FakeNode(9, '#document');
Object.assign(fakeDocument, {
  focused: null,
  createElement: (name) => new FakeElement(name), createElementNS: (namespace, name) => new FakeElement(name, namespace),
  createTextNode: (data) => new FakeText(data),
  createComment: (data) => Object.assign(new FakeNode(8, '#comment'), { data }),
  getElementById: (id) => fakeDocument.querySelector(`[id="${id}"]`),
  querySelector: (selector) => fakeDocument.documentElement.querySelector(selector),
  querySelectorAll: (selector) => fakeDocument.documentElement.querySelectorAll(selector)
});
Object.defineProperty(fakeDocument, 'activeElement', { get: () => fakeDocument.focused ?? fakeDocument.body });
fakeDocument.documentElement = fakeDocument.appendChild(new FakeElement('html'));
fakeDocument.body = fakeDocument.documentElement.appendChild(new FakeElement('body'));
fakeDocument.defaultView = globalThis;

// window je globalThis, sa istim slušaocima kao čvorovi (document ga stavlja na kraj putanje događaja).
for (const name of ['addEventListener', 'removeEventListener']) globalThis[name] = FakeNode.prototype[name];
const storage = new Map();
Object.assign(globalThis, {
  window: globalThis, document: fakeDocument, HTMLElement: FakeElement, HTMLIFrameElement: class {}, Node: FakeNode,
  IS_REACT_ACT_ENVIRONMENT: true,
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} })
});
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
  getItem: (key) => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, String(value)), removeItem: (key) => storage.delete(key)
} });

const { React, loadFrontendModule, requireFrontend } = await import('./frontendRenderHarness.js');
const { createRoot } = requireFrontend('react-dom/client');
const { MemoryRouter, useLocation } = requireFrontend('react-router-dom');

// Iscrtava element i vraća container, trenutnu putanju i unmount(). Promjene idu kroz act, pa su efekti gotovi.
async function mount(element, { path = '/' } = {}) {
  const container = fakeDocument.body.appendChild(new FakeElement('div'));
  const root = createRoot(container);
  const view = { container, location: null };
  const Location = () => { view.location = useLocation(); return null; };
  await React.act(async () => root.render(React.createElement(MemoryRouter, { initialEntries: [path] }, element, React.createElement(Location))));
  view.unmount = async () => {
    await React.act(async () => root.unmount());
    container.parentNode.removeChild(container);
  };
  return view;
}

// Tipka ide na fokusirani element; Enter na dugmetu ili linku, kao u pregledaču, postaje klik.
async function press(key) {
  const target = fakeDocument.activeElement;
  await React.act(async () => {
    const event = Object.assign(new Event('keydown', { bubbles: true, cancelable: true }), { key });
    if (target.dispatchEvent(event) && key === 'Enter' && target.matches('button, a')) target.dispatchEvent(clickEvent());
  });
}

const clickEvent = () => Object.assign(new Event('click', { bubbles: true, cancelable: true }), { button: 0, detail: 1 });

async function click(element) {
  await React.act(async () => {
    element.focus();
    element.dispatchEvent(clickEvent());
  });
}

// Zamjena za fetch: svaki poziv čeka dok ga test ne završi (answer), pa redoslijed odgovora bira test. Isti resurs
// može tražiti i karta pregleda (sa odgodom), zato jedan odgovor završava sve otvorene pozive te adrese.
function holdFetch() {
  const calls = [];
  globalThis.fetch = (url, options = {}) => new Promise((resolve) => {
    calls.push({ url: String(url), method: options.method ?? 'GET', resolve, isDone: false });
  });
  return async (method, suffix, body, status = 200) => {
    const open = calls.filter((call) => !call.isDone && call.method === method && call.url.endsWith(suffix));
    if (!open.length) throw new Error(`Nema otvorenog zahtjeva ${method} ${suffix}`);
    await React.act(async () => open.forEach((call) => {
      call.isDone = true;
      call.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
    }));
  };
}

const describeNode = (node) => (node instanceof FakeNode
  ? `<${node.nodeName.toLowerCase()}> ${JSON.stringify(node.textContent.slice(0, 80))}` : String(node));

// Poredi elemente po identitetu. assert.equal bi pri padu ispisivao cijelo React stablo i potrošio gigabajte memorije.
function assertSameNode(actual, expected, message = '') {
  if (actual !== expected) throw new Error(`${message ? `${message}: ` : ''}očekivan ${describeNode(expected)}, dobijen ${describeNode(actual)}`);
}

const findButton = (container, text) => container.querySelectorAll('button, a').find((element) => element.textContent.includes(text)) ?? null;

export { React, assertSameNode, click, findButton, holdFetch, loadFrontendModule, mount, press, requireFrontend };
