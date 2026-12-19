// Radnje nad lažnim DOM-om (tipka, klik, zadržani fetch) i pomoćne provjere čvorova.
import { FakeNode, fakeDocument } from './frontendFakeDom.js';
import { React } from './frontendRenderHarness.js';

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

export { assertSameNode, click, findButton, holdFetch, press };
