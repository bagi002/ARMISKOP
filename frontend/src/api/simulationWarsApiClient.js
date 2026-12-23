const runtimeHost = globalThis.location?.hostname ?? 'localhost';
const runtimeApiUrl = `http://${runtimeHost}:3001/api`;
const API_BASE_URL = import.meta.env.VITE_API_URL ?? runtimeApiUrl;

class WarApiError extends Error {
  constructor(message, code, status, preview = null) {
    super(message);
    this.name = 'WarApiError';
    this.code = code ?? 'unknown_error';
    this.status = status;
    this.preview = preview;
  }
}

async function parseWarResponse(response, fallbackMessage) {
  const responseText = await response.text();
  let responseBody = null;

  try {
    responseBody = responseText ? JSON.parse(responseText) : null;
  } catch (_error) {
    responseBody = null;
  }

  if (!response.ok) {
    throw new WarApiError(
      responseBody?.message ?? `${fallbackMessage} (HTTP ${response.status})`,
      responseBody?.code,
      response.status,
      responseBody?.preview ?? null
    );
  }

  return responseBody?.data;
}

async function requestWarApi(path, { method = 'GET', body = null, signal, fallbackMessage }) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    signal
  });

  return parseWarResponse(response, fallbackMessage);
}

export { WarApiError, requestWarApi };
