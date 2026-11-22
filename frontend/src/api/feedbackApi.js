// Prijava bugova / unapredjenja / predloga iz menija pauze (REQ-SW-636).
const runtimeHost = globalThis.location?.hostname ?? 'localhost';
const API_BASE_URL = import.meta.env.VITE_API_URL ?? `http://${runtimeHost}:3001/api`;

async function submitFeedback(payload) {
  const response = await fetch(`${API_BASE_URL}/feedback`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.message ?? 'Prijava nije poslata.');
  return body.data;
}

export { submitFeedback };
