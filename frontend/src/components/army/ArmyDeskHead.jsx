import { Link } from 'react-router-dom';
import { DeskContext } from '../../context/DeskContextSlot';

// Dosije vojske na Komandnom stolu (REQ-SW-1302, REQ-SW-1348): ime, kartice, pokazatelji i radnje su u jednom redu, a
// putanja, vlasnik, stanje bitke, popuna, bazni grad i povraci u drugoj traci uz odredišta.
function ArmyDeskHead({ crumb, name, title, relation, tabs, facts, back, actions, color }) {
  return (
    <>
      <DeskContext className="ks-context">
        <div className="army-head-relation">{relation}</div>
        {back}
        <nav className="army-crumbs" aria-label="Putanja">
          <Link to={crumb.to}>{crumb.label}</Link>
          <span className="visually-hidden" aria-current="page">{name}</span>
        </nav>
      </DeskContext>
      <header className="ks-bar army-head ks-army-head" style={{ '--army-state-color': color }}>
        <div className="ks-bar-title">{title}</div>
        <div className="ks-bar-tabs">{tabs}</div>
        <div className="ks-bar-actions">
          <details className="ks-army-facts">
            <summary>Pokazatelji vojske</summary>
            {facts}
          </details>
          {actions}
        </div>
      </header>
    </>
  );
}

export default ArmyDeskHead;
