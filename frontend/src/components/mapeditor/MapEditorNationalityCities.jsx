import { useState } from 'react';
import { citySlot, setCityPopulation, setCityShares } from '../../utils/mapNationalityDraftUi';
import MapEditorShareEditor from './MapEditorShareEditor';

const FIELDS = [
  ['nationalities', 'Stanovništvo (ko živi)'],
  ['birthNationalities', 'Rođeni (ko se rađa)']
];

function describeSetup(setup) {
  const shares = setup?.nationalities || setup?.birthNationalities ? 'zadato' : '100% titularna';
  return setup?.population ? `${shares} · ${setup.population.toLocaleString('sr')} st.` : shares;
}

// Gradovi po drzavi: sastav zivih i shema rodjenih (REQ-SW-644); `mapKeys` suzava spisak na izabranu drzavu (REQ-SW-1461).
function MapEditorNationalityCities({ draft, mapKeys = null }) {
  const [openSlot, setOpenSlot] = useState(null);
  const { cityNationalities, setCityNationalities, scenario } = draft;
  const cityPlans = mapKeys ? draft.cityPlans.filter((plan) => mapKeys.includes(plan.key)) : draft.cityPlans;
  const catalog = scenario.nationalities ?? [];
  if (!cityPlans.length) return <p className="muted-text">Gradovi se pojavljuju kada države imaju teritoriju.</p>;
  return cityPlans.map((plan) => (
    <article key={plan.key} className="me-scenario-card me-nation-cities">
      <h3>{plan.name}</h3>
      {plan.cities.map((city) => {
        const slot = citySlot(plan.key, city.index);
        const setup = cityNationalities[slot];
        const isOpen = openSlot === slot;
        return (
          <div key={slot} className="me-nation-city">
            <button type="button" className="me-nation-city-head" aria-expanded={isOpen} onClick={() => setOpenSlot(isOpen ? null : slot)}>
              <span>{city.name}</span>
              <span className="muted-text">{describeSetup(setup)}</span>
            </button>
            {isOpen ? (
              <div className="me-nation-city-body">
                <label className="me-nation-city-population">
                  Istorijski broj stanovnika (težina pri raspodjeli stanovništva države)
                  <input type="number" min="0" step="1000" value={setup?.population ?? ''} placeholder="nije zadato"
                    onChange={(event) => setCityNationalities((current) => setCityPopulation(current, slot, event.target.value))} />
                </label>
                {FIELDS.map(([field, title]) => (
                  <MapEditorShareEditor key={field} title={title} shares={setup?.[field]} catalog={catalog}
                    titularId={scenario.stateNationalities?.[plan.name]}
                    onChange={(shares) => setCityNationalities((current) => setCityShares(current, slot, field, shares))} />
                ))}
              </div>
            ) : null}
          </div>
        );
      })}
    </article>
  ));
}

export default MapEditorNationalityCities;
