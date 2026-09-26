import { computeLayoutResult } from '../utils/mapLayoutCompute.js';

const cache = {};

self.onmessage = (event) => {
  const { id, request } = event.data;
  try {
    self.postMessage({ id, result: computeLayoutResult(request, cache) });
  } catch (error) {
    self.postMessage({ id, error: error.message || 'Raspored mape nije izracunat.' });
  }
};
