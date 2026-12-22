import { useState } from 'react';
import EmbassyPanel from '../../embassy/EmbassyPanel';
import HostedEmbassiesCard from '../../embassy/HostedEmbassiesCard';
import { DossierSection } from '../../komanda';

// Odjeljak Ambasada (REQ-SW-1364): naša ambasada u izabranoj državi i njena kod nas, sa svim radnjama na mjestu.
// Drugu vodi samo onaj ko upravlja i tom državom (GM ili igrač sa više država).
function DossierEmbassySection({ simulationId, stateId, row, access, canAct, isHostedOpen = false, onChanged }) {
  const [managesHosted, setManagesHosted] = useState(isHostedOpen);
  const canManageHosted = canAct && !row.embassyBlocker && (!access?.usesSeats || access.ownsState(row.stateId));
  return (
    <div className="ks-section-stack">
      <DossierSection title={`Naša ambasada: ${row.name}`}>
        {canAct && !row.embassyBlocker ? (
          <EmbassyPanel simulationId={simulationId} senderId={stateId} hostId={row.stateId} onChanged={onChanged} />
        ) : (
          <>
            <p>{row.embassy ? `Nivo ${row.embassy.level} · diplomata ${row.embassy.diplomats}` : 'Nema ambasade.'}</p>
            {row.embassyBlocker ? <p className="ks-tone-quiet">{row.embassyBlocker}</p> : null}
          </>
        )}
      </DossierSection>
      <DossierSection title="Njihova ambasada kod nas">
        {row.hostedEmbassy ? <HostedEmbassiesCard simulationId={simulationId} embassies={[row.hostedEmbassy]} title={`Diplomate države ${row.name}`} />
          : <p className="ks-tone-quiet">{row.name} nema ambasadu kod nas.</p>}
        {canManageHosted ? (
          <details className="ks-older" open={managesHosted} onToggle={(event) => setManagesHosted(event.currentTarget.open)}>
            <summary>Vodi ambasadu države {row.name}</summary>
            {managesHosted ? <EmbassyPanel simulationId={simulationId} senderId={row.stateId} hostId={stateId} onChanged={onChanged} /> : null}
          </details>
        ) : null}
      </DossierSection>
    </div>
  );
}

export default DossierEmbassySection;
