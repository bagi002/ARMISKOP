// UN ekran u dizajn sistemu (REQ-SW-591, UI-10): metrike UN-a -> StatTile, glavni tabovi -> GameTabs.
const TONE_BY_UN = Object.freeze({ attention: 'gold', alert: 'red', primary: 'blue', info: 'blue' });

function toUnStatTiles(metrics) {
  return (metrics ?? []).map((metric) => ({
    key: metric.key,
    label: metric.label,
    value: String(metric.value),
    hint: metric.hint ?? null,
    tone: TONE_BY_UN[metric.tone] ?? 'neutral'
  }));
}

// Broj stavki je zlatna oznaka; "alert" tab (npr. clanice koje krse rezolucije) dobija i crveni "!".
function toUnGameTabs(tabs) {
  return (tabs ?? []).map((tab) => ({
    key: tab.key,
    label: tab.label,
    hint: tab.hint ?? null,
    badge: Number(tab.badge) > 0 ? tab.badge : null,
    alert: tab.badgeTone === 'alert' && Number(tab.badge) > 0 ? `${tab.hint}: ${tab.badge} zahtijeva paznju` : null
  }));
}

export { toUnGameTabs, toUnStatTiles };
