import { Link } from 'react-router-dom';
import BattleSideSwatch from '../battle/BattleSideSwatch';
import { DeskContext } from '../../context/DeskContextSlot';
import { ModuleBar } from '../komanda';
import { Chip } from '../ui';

// Strana u zaglavlju: oznaka u boji države (SVG, bez inline stila), uloga i ime.
function WarHeadSide({ role, name, color, note }) {
  return (
    <span className="war-head-side">
      <BattleSideSwatch color={color} />
      {role ? <small>{role}</small> : null}
      <strong>{name}</strong>
      {note ? <em>{note}</em> : null}
    </span>
  );
}

// Zajedničko zaglavlje rata i bitke u varijanti Štab (REQ-SW-958, uzor ArmyBanner iz REQ-SW-957): putanja,
// naslov, strane jedna naspram druge, status kao tekst uz boju, radnje desno i sažete činjenice u jednom redu.
// Lijeva ivica nosi boju prve strane (politička boja iz scenarija). Partija, datum, potez i budžet su u HUD-u i ne ponavljaju se ovdje.
// `tabs` (Komandni sto, REQ-SW-1348): naslov, strane i radnje su u jednom redu, kartice i činjenice u drugom, a putanja
// u drugoj traci uz odredišta.
function WarCommandHead({ crumbs, title, titleSlot = null, sides, status, actions, facts, color, tabs = null }) {
  const path = (
    <nav className="war-crumbs" aria-label="Putanja">
      {crumbs.map((crumb, index) => (
        <span key={crumb.key} className="war-crumb">
          {index ? <span aria-hidden="true">›</span> : null}
          {crumb.to ? <Link to={crumb.to}>{crumb.label}</Link> : <span aria-current="page">{crumb.label}</span>}
        </span>
      ))}
    </nav>
  );
  const relation = (
    <div className="war-head-relation">
      <WarHeadSide {...sides[0]} />
      <span className="war-head-versus" aria-label="protiv">VS</span>
      <WarHeadSide {...sides[1]} />
      {status ? <Chip tone={status.tone} title={status.hint ?? undefined}>{status.label}</Chip> : null}
      {status?.hint ? <span className="war-head-status-hint">{status.hint}</span> : null}
    </div>
  );
  if (tabs) {
    const stripFacts = facts.filter((fact) => fact.key !== 'loss-a' && fact.key !== 'loss-b');
    return (
      <>
        <DeskContext className="ks-context">{path}</DeskContext>
        <header className="ks-bar ks-war-head" style={color ? { '--war-head-color': color } : undefined}>
          <div className="ks-bar-title"><h1 title={title}>{title}</h1></div>
          {titleSlot}
          {relation}
          {actions ? <div className="ks-bar-actions">{actions}</div> : null}
        </header>
        <ModuleBar className="ks-war-facts-bar" tabs={tabs} factsLabel="Činjenice" facts={stripFacts.map((fact) => ({
          key: fact.key, label: fact.label, tone: fact.tone === 'red' ? 'bad' : undefined,
          value: fact.hint ? <>{fact.value}<small>{fact.hint}</small></> : fact.value
        }))} />
      </>
    );
  }
  return (
    <header className="war-head" style={color ? { '--war-head-color': color } : undefined}>
      {path}
      <div className="war-head-identity">
        <div className="war-head-title">
          <h1 className="ui-title">{title}</h1>
          {titleSlot}
          {relation}
        </div>
        {actions ? <div className="war-head-actions">{actions}</div> : null}
      </div>
      <dl className="war-head-facts">
        {facts.map((fact) => (
          <div key={fact.key} className={fact.tone === 'red' ? 'is-alert' : undefined}>
            <dt>{fact.label}</dt>
            <dd>{fact.value}{fact.hint ? <small>{fact.hint}</small> : null}</dd>
          </div>
        ))}
      </dl>
    </header>
  );
}

export default WarCommandHead;
