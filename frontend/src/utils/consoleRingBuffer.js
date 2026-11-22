// Prstenasti bafer konzole pregledaca za bug prijave (REQ-SW-636).

const MAX_ENTRIES = 80;
const MAX_ARG_LENGTH = 500;
const buffer = [];
let installed = false;

function truncate(value) {
  const text = String(value ?? '');
  return text.length > MAX_ARG_LENGTH ? `${text.slice(0, MAX_ARG_LENGTH)}…` : text;
}

function serializeArg(arg) {
  if (arg instanceof Error) return truncate(`${arg.name}: ${arg.message}`);
  if (typeof arg === 'string') return truncate(arg);
  try {
    return truncate(JSON.stringify(arg));
  } catch {
    return truncate(arg);
  }
}

function pushEntry(level, args) {
  const stamp = new Date().toISOString().slice(11, 23);
  buffer.push(`[${stamp}] ${level.toUpperCase()} ${[...args].map(serializeArg).join(' ')}`);
  if (buffer.length > MAX_ENTRIES) buffer.splice(0, buffer.length - MAX_ENTRIES);
}

function installConsoleRingBuffer() {
  if (installed || typeof console === 'undefined') return;
  installed = true;
  for (const level of ['log', 'info', 'warn', 'error', 'debug']) {
    const original = console[level]?.bind(console);
    if (typeof original !== 'function') continue;
    console[level] = (...args) => {
      try {
        pushEntry(level, args);
      } catch {
        // Bafer ne smije sruiti konzolu.
      }
      original(...args);
    };
  }
}

function readConsoleRingBuffer() {
  return buffer.join('\n');
}

export { installConsoleRingBuffer, readConsoleRingBuffer };
