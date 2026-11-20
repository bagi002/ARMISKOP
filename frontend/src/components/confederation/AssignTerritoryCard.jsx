import { useState } from 'react';
import AssignTerritoryModal from './AssignTerritoryModal';

// Kartica Upravljanje: predaja / oduzimanje teritorije clanici van mira (REQ-SW-544).
function AssignTerritoryCard({ simulationId, confederationStateId, members = [], onDone }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <section className="panel-card state-assign-territory-card">
        <h3>Raspodjela teritorije</h3>
        <p className="muted-text">
          Predaj federalne celije republici ili oduzmi teritoriju republici u federalnu kontrolu — i van
          mirovnog sporazuma.
        </p>
        <button
          type="button"
          className="button primary"
          disabled={!members.length}
          onClick={() => setOpen(true)}
        >
          Raspodijeli teritoriju...
        </button>
        {!members.length ? (
          <p className="muted-text">Nema clanica kojima se moze dodijeliti teritorija.</p>
        ) : null}
      </section>
      {open ? (
        <AssignTerritoryModal
          simulationId={simulationId}
          confederationStateId={confederationStateId}
          members={members}
          onClose={() => setOpen(false)}
          onDone={onDone}
        />
      ) : null}
    </>
  );
}

export default AssignTerritoryCard;
