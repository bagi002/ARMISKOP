import { DeskContext } from '../../context/DeskContextSlot';
import NationalityCard from '../NationalityCard';
import { ModuleBar } from '../komanda';
import ForeignStateWork from './foreign/ForeignStateWork';

// Tuđa država na Komandnom stolu (REQ-SW-615, REQ-SW-1348, REQ-SW-1391): snaga je u traci, a odnos, radnja i ambasada
// stoje pored poređenja „Mi i oni“, pa se odluka donosi bez pomjeranja stranice.
function DiplomaticStateDesk({ simulationId, target, reputation, focus, strength, nationalities, back, actions }) {
  const people = (
    <section className="ks-plate ks-scroll ks-foreign-people" aria-label="Stanovništvo">
      <NationalityCard variant="tile" nationalities={nationalities} homeLabel="domaći"
        footnote={target.isConfederation ? 'Zbir stanovništva republika članica.' : undefined} />
    </section>
  );
  return (
    <div className="ks-foreign-state" style={{ '--ks-drzava': target.color }}>
      <DeskContext className="ks-context">{back}</DeskContext>
      <ModuleBar title={<><span className="ks-swatch" aria-hidden="true" />{target.name}</>}
        note={reputation === null ? 'Diplomatski pregled' : `Diplomatski pregled · reputacija ${reputation}`}
        facts={strength.map(({ key, label, value }) => ({ key, label, value }))} factsLabel="Snaga države">
        {actions}
      </ModuleBar>
      {focus ? <ForeignStateWork key={`${focus.id}/${target.id}`} simulationId={simulationId} target={target} focus={focus}>{people}</ForeignStateWork> : (
        <div className="ks-foreign-work">
          <section className="ks-plate ks-dossier" aria-label="Odnos i ambasada">
            <header className="ks-dossier-head"><div><h2>Odnos</h2><p>Kad vodiš državu, ovdje ćeš vidjeti odnos i sporazume prema njoj.</p></div></header>
          </section>
          {people}
        </div>
      )}
    </div>
  );
}

export default DiplomaticStateDesk;
