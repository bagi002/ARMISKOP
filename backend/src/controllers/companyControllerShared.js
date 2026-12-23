import { WarError } from '../services/warErrors.js';

// Tanki kontroleri kompanija i nabavke: servis dobija params, body, query i opcije gledaoca; greske se prevode u HTTP status.
function viewerOf(request) {
  return { player: request?.multiplayer ? request.multiplayer.player : undefined };
}

function respond(handler, successStatus = 200) {
  return async (request, response) => {
    try {
      response.status(successStatus).json({ data: await handler(request.params, request.body, request.query, request) });
    } catch (error) {
      if (error instanceof WarError) {
        response.status(error.statusCode).json({ message: error.message, code: error.code });
        return;
      }
      response.status(error.message === 'Simulacija nije pronadjena.' ? 404 : 400).json({ message: error.message });
    }
  };
}

export { respond, viewerOf };
