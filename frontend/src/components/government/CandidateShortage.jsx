import { GameButton } from '../ui';

// Stvarni razlog zašto nema koga imenovati i put do novih inženjera (REQ-SW-1385).
function CandidateShortage({ shortage, id }) {
  if (!shortage) return null;
  return (
    <div className="gov-shortage" id={id}>
      <p><strong>{shortage.reason}</strong> {shortage.advice}</p>
      {shortage.peopleTo ? <GameButton size="small" to={shortage.peopleTo}>Otvori Narod</GameButton> : null}
    </div>
  );
}

export default CandidateShortage;
