import { WEAPON_CATEGORY_ORDER } from '../../../../shared/weapons/unitFormationPolicy.js';
import { resolveReferenceProduct } from '../../companies/productCostPolicy.js';

// Procjena cijene kategorije bez ponude na marketu (zahtjev budzeta vojske, REQ-SW-463): referentni proizvod kompanija.
function resolveReferencePrices() {
  return Object.fromEntries(WEAPON_CATEGORY_ORDER.map((category) => [category, resolveReferenceProduct(category).baseValue]));
}

export { resolveReferencePrices };
