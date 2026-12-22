import { DeskContext } from '../../context/DeskContextSlot';

// Traka grada na Komandnom stolu (REQ-SW-635, REQ-SW-1348): ime, kartice, pokazatelji i radnje u jednom redu.
// Kome grad pripada i svi povraci su u drugoj traci. Nezaposlenost stoji uz kasu na svakoj kartici, da je igrač
// vidi bez traženja po Pregledu (REQ-SW-1327, Issue #807).
function CityDeskHeader({ name, color, budget, unemployment, badges, relation, links, actions, nameEditor, tabs }) {
  return (
    <>
      <DeskContext className="ks-context">
        <div className="dossier-relation">{relation}</div>
        <nav className="dossier-links" aria-label="Veze">{links}</nav>
      </DeskContext>
      <header className="ks-bar ks-city-head" style={{ '--ks-drzava': color }}>
        <div className="ks-bar-title">
          <span className="ks-swatch" aria-hidden="true" />
          {nameEditor ?? <h1 title={name}>{name}</h1>}
          {nameEditor ? null : badges}
        </div>
        {tabs ? <div className="ks-bar-tabs">{tabs}</div> : null}
        <dl className="ks-bar-facts" aria-label="Pokazatelji grada">
          {unemployment ? (
            <div className={`ks-city-unemployment tone-${unemployment.tone}`} title={unemployment.hint}>
              <dt>{unemployment.label}</dt>
              <dd>{unemployment.value}{unemployment.hint ? <small>{unemployment.hint}</small> : null}</dd>
            </div>
          ) : null}
          <div title={budget.hint}><dt>{budget.label}</dt><dd>{budget.value}</dd></div>
        </dl>
        {actions ? <div className="ks-bar-actions dossier-actions">{actions}</div> : null}
      </header>
    </>
  );
}

export default CityDeskHeader;
