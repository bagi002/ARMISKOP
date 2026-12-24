// Pregled clanica u edit modalu — bez Dodaj/Ukloni i bez doprinosa (REQ-SW-532).
function ConfederationMembersReadonly({ members = [] }) {
  return (
    <div className="members-editor-section">
      <div className="members-editor-header">
        <h3>Članice konfederacije</h3>
      </div>
      <p className="ui-muted">
        Procenat budžeta članica uređuje se na kartici Ekonomija. Nova članica se prima na
        Upravljanju (Primi članicu) ili formiranjem republike; izlazak ide preko nezavisnosti.
      </p>
      {members.length === 0 ? (
        <p className="ui-muted">Konfederacija trenutno nema članice.</p>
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
