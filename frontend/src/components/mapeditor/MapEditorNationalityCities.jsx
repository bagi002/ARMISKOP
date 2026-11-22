import { useState } from 'react';
import { citySlot, setCityShares } from '../../utils/mapNationalityDraftUi';
import MapEditorShareEditor from './MapEditorShareEditor';

const FIELDS = [
  ['nationalities', 'Stanovnistvo (ko zivi)'],
  ['birthNationalities', 'Rodjeni (ko se radja)']
];

// Gradovi po drzavi: sastav zivih i shema rodjenih (REQ-SW-644).
function MapEditorNationalityCities({ draft }) {
  const [openSlot, setOpenSlot] = useState(null);
  const { cityPlans, cityNationalities, setCityNationalities, scenario } = draft;
  const catalog = scenario.nationalities ?? [];
  if (!cityPlans.length) return <p className="muted-text">Gradovi se pojavljuju kada drzave imaju teritoriju.</p>;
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
              <span className="muted-text">{setup ? 'zadato' : '100% titularna'}</span>
            </button>
            {isOpen ? (
              <div className="me-nation-city-body">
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
