// Perkovi koje inženjer sam bira (REQ-SW-1658): samo prikaz, bez ikakve radnje igrača.
function EngineerWorkPerks({ dossier }) {
  if (!dossier) return null;
  return (
    <>
      <h3>Perkovi na poslu</h3>
      <ul className="engineer-work-perks">
        {dossier.entries.map((perk) => (
          <li key={perk.key} className={perk.active ? 'is-active' : 'is-dormant'}>
            <span className="engineer-work-perks-head">
              <strong>{perk.label}</strong>
              <span className={perk.active ? 'positive' : 'ui-muted'}>{perk.active ? 'Radi' : 'Miruje'}</span>
            </span>
            <span>{perk.effect}</span>
            <small className="ui-muted">
              {perk.diploma ? `sa diplome (potez ${perk.turn})` : `izabran na nivou ${perk.level}, potez ${perk.turn}`} · {perk.reason}
            </small>
          </li>
        ))}
      </ul>
      <p className="engineer-work-perks-next ui-muted">{dossier.nextChoice}</p>
    </>
  );
}

export default EngineerWorkPerks;
