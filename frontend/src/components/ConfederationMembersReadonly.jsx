// Pregled clanica u edit modalu — bez Dodaj/Ukloni i bez doprinosa (REQ-SW-532).
function ConfederationMembersReadonly({ members = [] }) {
  return (
    <div className="members-editor-section">
      <div className="members-editor-header">
        <h3>Clanice konfederacije</h3>
      </div>
      <p className="muted-text">
        Procenat budzeta clanica ureduje se na kartici Ekonomija. Nova clanica se prima na
        Upravljanju (Primi clanicu) ili formiranjem republike; izlazak ide preko nezavisnosti.
      </p>
      {members.length === 0 ? (
        <p className="muted-text">Konfederacija trenutno nema clanice.</p>
      ) : (
        <ul className="confederation-members-readonly">
          {members.map((member) => (
            <li key={member.stateId ?? member.id}>{member.name}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default ConfederationMembersReadonly;
