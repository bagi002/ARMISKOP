import { categoryTone } from '../../utils/weaponCategoryUi';
import WeaponCategoryArt from '../market/WeaponCategoryArt';

// Silueta artikla uz naslov zahtjeva i pregovora: ista slika kao u registru ponuda (REQ-SW-1463).
function ProductArt({ category, productId }) {
  if (!category) return null;
  return <span className={`procurement-detail-art tone-${categoryTone(category)}`}><WeaponCategoryArt category={category} seed={productId} /></span>;
}

export default ProductArt;
