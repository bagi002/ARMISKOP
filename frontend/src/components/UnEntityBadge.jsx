import { resolveUnEntityTypeLabel } from '../utils/simulationUnUi';

function UnEntityBadge({ isConfederation }) {
  return (
    <span className={`un-tag ${isConfederation ? 'confederation' : 'state'}`}>
      {resolveUnEntityTypeLabel(isConfederation)}
    </span>
  );
}

export default UnEntityBadge;
