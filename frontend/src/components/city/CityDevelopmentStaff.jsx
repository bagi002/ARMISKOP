import { EngineerAvatar } from '../education/EducationBadges';

// Inženjeri se samo prikazuju; posao biraju sami (REQ-SW-1637).
function CityDevelopmentStaff({ company, professionName }) {
  return (
    <section className="factory-engineer-effects" aria-label="Inženjeri razvojne kompanije">
      <header>
        <strong>Inženjeri</strong>
        <span className="ui-muted">{company.filledSeats} / {company.seats} mjesta · struka: {professionName}</span>
      </header>
      {company.engineers.length > 0 ? (
        <ul className="factory-engineer-list">
          {company.engineers.map((engineer) => (
            <li key={engineer.id}>
              <EngineerAvatar engineer={engineer} size="sm" />
              <span>{engineer.firstName} {engineer.lastName}</span>
              <span className="ui-muted">nivo {engineer.level}</span>
            </li>
          ))}
        </ul>
      ) : <p className="ui-muted">Inženjeri sami biraju posao; prazna mjesta se popunjavaju iz univerziteta države.</p>}
    </section>
  );
}

export default CityDevelopmentStaff;
