const WAR_ERROR_STATUS = {
  validation: 400,
  not_found: 404,
  conflict: 409
};

class WarError extends Error {
  constructor(message, code, kind) {
    super(message);
    this.name = 'WarError';
    this.code = code;
    this.kind = kind;
    this.statusCode = WAR_ERROR_STATUS[kind] ?? 400;
  }
}

function validationError(message, code = 'invalid_payload') {
  return new WarError(message, code, 'validation');
}

function notFoundError(message, code = 'not_found') {
  return new WarError(message, code, 'not_found');
}

function conflictError(message, code) {
  return new WarError(message, code, 'conflict');
}

function resolveWarErrorResponse(error) {
  if (error instanceof WarError) {
    return { statusCode: error.statusCode, body: { message: error.message, code: error.code, ...(error.preview ? { preview: error.preview } : {}) } };
  }

  if (error.message === 'Simulacija nije pronadjena.') {
    return { statusCode: 404, body: { message: error.message, code: 'simulation_not_found' } };
  }

  return {
    statusCode: 500,
    body: { message: 'Neocekivana greska servera.', code: 'internal_error' }
  };
}

export { WarError, conflictError, notFoundError, resolveWarErrorResponse, validationError };
