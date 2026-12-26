import assert from 'node:assert/strict';
import test from 'node:test';
import {
  conflictError,
  notFoundError,
  resolveWarErrorResponse,
  validationError
} from '../../src/services/warErrors.js';

test('poznate greske rata zadrzavaju ugovorene HTTP statuse i kodove', () => {
  assert.deepEqual(resolveWarErrorResponse(validationError('Nevalidan unos.', 'invalid_war')), {
    statusCode: 400,
    body: { message: 'Nevalidan unos.', code: 'invalid_war' }
  });
  assert.deepEqual(resolveWarErrorResponse(notFoundError('Rat nije pronađen.', 'war_not_found')), {
    statusCode: 404,
    body: { message: 'Rat nije pronađen.', code: 'war_not_found' }
  });
  assert.deepEqual(resolveWarErrorResponse(conflictError('Verzija nije aktuelna.', 'war_version_conflict')), {
    statusCode: 409,
    body: { message: 'Verzija nije aktuelna.', code: 'war_version_conflict' }
  });
});

test('programska greska se ne predstavlja kao nevalidan zahtev klijenta', () => {
  assert.deepEqual(resolveWarErrorResponse(new ReferenceError('missingDependency is not defined')), {
    statusCode: 500,
    body: { message: 'Neočekivana greška servera.', code: 'internal_error' }
  });
});
