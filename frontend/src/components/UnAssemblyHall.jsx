import { formatUnInGameDate, resolveUnEntityTypeLabel } from '../utils/simulationUnUi';

function resolveMemberTone(stateName) {
  const palette = ['tone-a', 'tone-b', 'tone-c', 'tone-d', 'tone-e', 'tone-f'];
  let hash = 0;

  for (const character of String(stateName ?? '')) {
    hash = (hash * 31 + character.charCodeAt(0)) % 10000;
  }

  return palette[hash % palette.length];
}

function UnAssemblyHall({ members, requiredMajorityVotes }) {
  const normalizedMembers = Array.isArray(members) ? members : [];
  const confederationCount = normalizedMembers.filter((member) => member.isConfederation).length;
  const sortedMembers = [...normalizedMembers].sort((leftMember, rightMember) =>
    leftMember.stateName.localeCompare(rightMember.stateName)
  );

  return (
    <section className="panel-card unv2-assembly">
      <header className="unv2-assembly-head">
        <h2>Skupstinska sala</h2>
        <p className="muted-text">Pregled delegacija i trenutno pravilo vecine za sve glasacke odluke.</p>
      </header>

      <div className="unv2-majority-chip">
        <span>Potrebno glasova ZA:</span>
        <strong>{requiredMajorityVotes}</strong>
      </div>

      <div className="unv2-assembly-board" aria-label="UN floor delegacija">
        {normalizedMembers.length > 0 ? (
          normalizedMembers.map((member) => (
            <article
              key={member.stateId}
              className={`unv2-delegate-seat ${resolveMemberTone(member.stateName)}${
                member.isConfederation ? ' is-confederation' : ''
              }`}
            >
              <strong>{member.stateName}</strong>
              <span>{resolveUnEntityTypeLabel(member.isConfederation)}</span>
            </article>
          ))
        ) : (
          <p className="muted-text">UN jos nema aktivnih clanica.</p>
        )}
      </div>

      <section className="unv2-roster">
        <h3>Delegacijski roster</h3>
        <div className="unv2-roster-metrics">
          <span>Ukupno clanica: {normalizedMembers.length}</span>
          <span>Konfederacije: {confederationCount}</span>
          <span>Drzave: {normalizedMembers.length - confederationCount}</span>
        </div>

        {sortedMembers.length > 0 ? (
          <div className="unv2-roster-list">
            {sortedMembers.map((member) => (
              <article key={member.stateId} className="unv2-roster-item">
                <div>
                  <strong>{member.stateName}</strong>
                  <span className={`un-type-badge ${member.isConfederation ? 'confederation' : 'state'}`}>
                    {resolveUnEntityTypeLabel(member.isConfederation)}
                  </span>
                </div>
                <span className="muted-text">Clanica od: {formatUnInGameDate(member.joinedYear, member.joinedMonth)}</span>
              </article>
            ))}
          </div>
        ) : (
          <p className="muted-text">Roster ce biti prikazan kada UN dobije prve clanice.</p>
        )}
      </section>
    </section>
  );
}

export default UnAssemblyHall;
