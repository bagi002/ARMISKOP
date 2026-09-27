import { useMemo } from 'react';
import { formatPopulation } from '../utils/cityEconomyUi';
import { listCityOwnerChanges, resolveDisplayedHolders } from '../utils/peaceTerritoryMapUi';

// Gradovi koji po sporazumu menjaju drzavu (trenutni prikaz -> stanje posle sporazuma).
function PeaceCityChanges({ map, finalHolders, nameOf }) {
  const currentHolders = useMemo(() => resolveDisplayedHolders(map.record), [map.record]);
  const changes = listCityOwnerChanges(map.context, map.record?.cities, currentHolders, finalHolders);
  if (changes.length === 0) return <p className="muted-text">Nijedan grad ne menja drzavu.</p>;

  return (
    <ul className="peace-city-changes">
      {changes.map((city) => (
        <li key={city.id}>
          <strong>{city.name}</strong> ({formatPopulation(city.population)} st.): {nameOf(city.fromStateId)} → {nameOf(city.toStateId)}
        </li>
      ))}
    </ul>
  );
}

export default PeaceCityChanges;
