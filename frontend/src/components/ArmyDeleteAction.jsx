import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { deleteSimulationArmy } from '../api/simulationsApi';

function isArmyEmpty(army) {
  const weaponStacks = Array.isArray(army.weaponStacks) ? army.weaponStacks : [];
  return weaponStacks.length === 0 && Number(army.totalWeaponCount ?? 0) === 0;
}

function ArmyDeleteAction({ army, simulationId }) {
  const navigate = useNavigate();
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  if (!isArmyEmpty(army)) {
    return null;
  }

  const handleDelete = async () => {
    if (isDeleting) {
      return;
    }

    const isConfirmed = globalThis.confirm(
      `Obrisati kompletnu vojsku "${army.name}" i sve njene prazne grupe?`
    );

    if (!isConfirmed) {
      return;
    }

    try {
      setIsDeleting(true);
      setErrorMessage('');
      await deleteSimulationArmy(simulationId, army.id);
      navigate(`/simulations/${simulationId}/armies`, { replace: true });
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="armyv3-delete-action">
      <button
        type="button"
        className="button danger"
        disabled={isDeleting}
        title="Obrisi kompletnu vojsku i sve njene prazne grupe"
        onClick={handleDelete}
      >
        {isDeleting ? 'Brisanje...' : 'Obrisi vojsku'}
      </button>
      {errorMessage ? <small className="form-message error">{errorMessage}</small> : null}
    </div>
  );
}

export default ArmyDeleteAction;
