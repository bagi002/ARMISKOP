import { useId } from 'react';
import ArmoredArt from './weaponArtArmored';
import ArtilleryArt from './weaponArtArtillery';
import HelicopterArt from './weaponArtHelicopters';
import AircraftArt from './weaponArtPlanes';
import PvoArt from './weaponArtPvo';
import SmallArmsArt from './weaponArtRifles';
import TankArt from './weaponArtTanks';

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

// Prelivi uzimaju boju iz svoje slike (currentColor), pa svaka slika ima svoje, sa jedinstvenim id-om (REQ-SW-1464).
function ShadeGradient({ id, tone }) {
  return (
    <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" className={`wa-stop-${tone}-top`} />
      <stop offset="1" className={`wa-stop-${tone}-bottom`} />
    </linearGradient>
  );
}

// Silueta kategorije; uz id artikla bira jednu od tri varijante, pa ista kategorija nije uvijek ista slika (REQ-SW-256, REQ-SW-1332).
function WeaponCategoryArt({ category, seed, className = '' }) {
  const id = `wa${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const Art = ART[category] ?? TankArt;
  const variant = artVariant(seed);
  return (
    <svg className={`weapon-art ${className}`} viewBox="0 0 120 60" aria-hidden="true" data-art-variant={variant}
      style={{ '--wa-hull': `url(#${id}h)`, '--wa-wood': `url(#${id}w)` }}>
      <defs>
        <ShadeGradient id={`${id}h`} tone="hull" />
        <ShadeGradient id={`${id}w`} tone="wood" />
      </defs>
      <Art variant={variant} />
    </svg>
  );
}

export default WeaponCategoryArt;
