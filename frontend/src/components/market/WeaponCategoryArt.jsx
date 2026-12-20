import { ArmoredArt, ArtilleryArt, SmallArmsArt, TankArt } from './weaponArtGround';
import { AircraftArt, HelicopterArt, PvoArt } from './weaponArtAir';

const ART = {
  small_arms: SmallArmsArt,
  tanks: TankArt,
  armored_vehicles: ArmoredArt,
  artillery: ArtilleryArt,
  pvo: PvoArt,
  helicopters: HelicopterArt,
  aircraft: AircraftArt
};

function artVariant(seed) {
  const number = Number(seed);
  if (!Number.isFinite(number)) return 0;
  return Math.abs(Math.trunc(number)) % 3;
}

// Silueta kategorije; uz id artikla bira jednu od tri varijante, pa ista kategorija nije uvijek ista slika (REQ-SW-256, REQ-SW-1332).
function WeaponCategoryArt({ category, seed, className = '' }) {
  const Art = ART[category] ?? TankArt;
  const variant = artVariant(seed);
  return (
    <svg className={`weapon-art ${className}`} viewBox="0 0 120 60" aria-hidden="true" data-art-variant={variant}>
      <Art variant={variant} />
    </svg>
  );
}

export default WeaponCategoryArt;
