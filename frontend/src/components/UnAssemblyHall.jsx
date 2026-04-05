import { resolveUnEntityTypeLabel } from '../utils/simulationUnUi';

function resolveSeatTone(stateName) {
  const palette = ['#5f8fbf', '#5fba8d', '#b89a5f', '#9f6db2', '#b56f6f', '#6f9ea5'];
  let hash = 0;

  for (const character of String(stateName ?? '')) {
    hash = (hash * 31 + character.charCodeAt(0)) % 10000;
  }

  return palette[hash % palette.length];
}

function resolveSeatStyle(index, totalMembers) {
  const angleRange = 152;
  const angleStep = totalMembers > 1 ? angleRange / (totalMembers - 1) : 0;
  const angle = -76 + angleStep * index;
  const radius = totalMembers > 14 ? 218 + (index % 2) * 26 : 210;

  return {
    transform: `rotate(${angle}deg) translateY(-${radius}px) rotate(${-angle}deg)`
  };
}

function UnAssemblyHall({ members }) {
  const normalizedMembers = Array.isArray(members) ? members : [];
  const confederationCount = normalizedMembers.filter((member) => member.isConfederation).length;

  return (
    <section className="panel-card un-assembly-card">
      <div className="un-assembly-header">
        <h2>Skupstina clanica UN</h2>
        <p className="muted-text">Polukruzni raspored delegacija i glasackih mesta generalne skupstine.</p>
        <div className="un-assembly-kpis">
          <span>Delegacija: {normalizedMembers.length}</span>
          <span>Konfederacije: {confederationCount}</span>
          <span>Drzave: {normalizedMembers.length - confederationCount}</span>
        </div>
      </div>

      <div className="un-assembly-hall" role="img" aria-label="Skupstina clanica UN">
        <div className="un-assembly-ring outer" />
        <div className="un-assembly-ring mid" />
        <div className="un-assembly-ring inner" />
        <div className="un-assembly-podium">
          <strong>UN</strong>
          <span>Generalna skupstina</span>
        </div>

        {normalizedMembers.length > 0 ? (
          normalizedMembers.map((member, index) => (
            <article
              key={member.stateId}
              className={`un-seat${member.isConfederation ? ' is-confederation' : ''}`}
              style={{
                ...resolveSeatStyle(index, normalizedMembers.length),
                borderColor: resolveSeatTone(member.stateName)
              }}
            >
              <span className="un-seat-name">{member.stateName}</span>
              <span className="un-seat-kind">{resolveUnEntityTypeLabel(member.isConfederation)}</span>
            </article>
          ))
        ) : (
          <p className="un-assembly-empty muted-text">
            Trenutno nema clanica. Prva drzava ili konfederacija koja podnese zahtev ulazi automatski.
          </p>
        )}
      </div>
    </section>
  );
}

export default UnAssemblyHall;
