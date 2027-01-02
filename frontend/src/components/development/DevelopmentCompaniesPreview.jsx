import { Link } from 'react-router-dom';
import { professionLabel } from '../../../../shared/education/index.js';
import { formatEur, statePath } from '../../utils/cityEconomyUi';
import { summarizeDevelopmentByState } from '../../utils/developmentCompaniesUi';
import { GameButton } from '../ui';
import { WorldDirectoryPreview } from '../world/WorldDirectoryDesk';

// Desna ploča spiska (REQ-SW-1745): izabrana kompanija sa inženjerima, a bez izbora zbir po državama i kako se otvara.
function DevelopmentCompanyPreview({ simulationId, company, href }) {
  const facts = [
    { label: 'Nivo', value: company.level },
    { label: 'Struka biroa', value: professionLabel(company.profession) ?? '—' },
    { label: 'Inženjeri', value: `${company.filledSeats} / ${company.seats}` },
    { label: 'Prihod po potezu', value: formatEur(company.income) }
  ];
  return (
    <>
      <WorldDirectoryPreview title={company.name} subtitle={`${company.typeLabel} · ${company.cityName}, ${company.stateName}`}
        access={{ label: company.isOccupied ? 'Okupiran grad, ne radi' : href ? 'Dosije dostupan' : 'Samo pregled', tone: company.isOccupied ? 'red' : 'neutral' }}
        facts={facts}>
        {href ? <GameButton size="small" variant="primary" to={href}>Otvori u gradu</GameButton> : null}
      </WorldDirectoryPreview>
      {company.engineers.length ? (
        <ul className="ks-development-staff" aria-label="Inženjeri kompanije">
          {company.engineers.map((engineer) => (
            <li key={engineer.id}>
              <Link to={`/simulations/${simulationId}/engineers?scope=all&engineer=${engineer.id}`}>{engineer.firstName} {engineer.lastName}</Link>
              <small>Nv. {engineer.level} · {professionLabel(engineer.profession) ?? '—'}{engineer.profession !== company.profession ? ' (van struke)' : ''}</small>
            </li>
          ))}
        </ul>
      ) : <p className="ks-tone-quiet">Nema inženjera. Dolaze sami kad im posao ovdje vrijedi najviše.</p>}
    </>
  );
}

function DevelopmentStatesPreview({ simulationId, companies }) {
  return (
    <div className="ks-development-states">
      <header className="ks-world-preview-head"><h2>Po državama</h2></header>
      <ul>
        {summarizeDevelopmentByState(companies).map((state) => (
          <li key={state.stateId}>
            <span className="state-color-dot" style={{ background: state.color ?? 'var(--ks-tih)' }} aria-hidden="true" />
            <Link to={statePath(simulationId, state.stateId)}>{state.name}</Link>
            <small>{state.count} · inženjeri {state.filled} / {state.seats}</small>
            <strong>{formatEur(state.income)}</strong>
          </li>
        ))}
      </ul>
      <p className="ks-tone-quiet">Proizvođači oružja nisu ovdje, nego u <Link to={`/simulations/${simulationId}/companies`}>Kompanijama</Link>.</p>
    </div>
  );
}

export { DevelopmentCompanyPreview, DevelopmentStatesPreview };
