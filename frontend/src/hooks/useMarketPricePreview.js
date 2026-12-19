import { useEffect, useState } from 'react';
import { previewWeaponPrice } from '../api/weaponPricingApi';

function useMarketPricePreview(simulationId, isOpen, category, attack, defense, health) {
  const key = JSON.stringify([simulationId, category, attack, defense, health]);
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (!isOpen) return undefined;
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const quote = await previewWeaponPrice(simulationId, {
          category, attack: Number(attack), defense: Number(defense), health: Number(health)
        });
        if (!Number.isFinite(quote?.price) || quote.price <= 0) throw new Error('Cijena trenutno nije dostupna.');
        if (active) setResult({ key, price: quote.price, error: '' });
      } catch (error) {
        if (active) setResult({ key, price: null, error: error.message });
      }
    }, 150);
    return () => { active = false; clearTimeout(timer); };
  }, [simulationId, isOpen, key, category, attack, defense, health]);
  return result?.key === key ? result : { price: null, error: '' };
}

export { useMarketPricePreview };
