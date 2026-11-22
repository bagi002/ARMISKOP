// Tonovi i mjere za ekrane nabavke (US-UX-5, REQ-SW-160, REQ-SW-180, REQ-SW-292): status -> ton kita,
// procenat trake i vremenska linija obaveza bez inline stilova.

const STATUS_TONES = Object.freeze({
  active: 'green',
  offered: 'green',
  open: 'green',
  won: 'green',
  awarded: 'green',
  healthy: 'green',
  accepted: 'green',
  delivered: 'green',
  paid: 'green',
  paused_payment: 'gold',
  paused_delivery: 'gold',
  development: 'gold',
  caution: 'gold',
  due: 'gold',
  pending: 'gold',
  ready: 'blue',
  rejected: 'red',
  cancelled: 'red',
  expired: 'red',
  lost: 'red',
  crisis: 'red'
});

const ACCENT_BY_TONE = Object.freeze({ green: 'green', gold: 'gold', red: 'red' });

function statusTone(status) {
  return STATUS_TONES[status] ?? 'neutral';
}

// Akcent GamePanel-a za status (neutralan status nema akcent).
function statusAccent(status) {
  return ACCENT_BY_TONE[statusTone(status)] ?? 'none';
}

// Procenat 0..100 (zaokruzen) za SVG traku; nevalidne vrijednosti daju 0.
function barPercent(value, max) {
  const amount = Number(value);
  const limit = Number(max);
  if (!Number.isFinite(amount) || !Number.isFinite(limit) || limit <= 0 || amount <= 0) return 0;
  return Math.min(100, Math.round((amount / limit) * 100));
}

// Obaveze po potezima -> stavke vremenske linije: najveca obaveza je 100%, potez bez iznosa je prazan.
function buildObligationTimeline(obligations) {
  const list = Array.isArray(obligations) ? obligations : [];
  const maxAmount = Math.max(0, ...list.map((entry) => Number(entry.amount) || 0));
  return list.map((entry) => ({
    turn: entry.turn,
    amount: Number(entry.amount) || 0,
    percent: barPercent(entry.amount, maxAmount),
    isEmpty: !(Number(entry.amount) > 0)
  }));
}

export { barPercent, buildObligationTimeline, statusAccent, statusTone };
