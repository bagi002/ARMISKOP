// Sastav vlade u vesti o novom mandataru (REQ-SW-316): premijer pa ministarstva redom, nova imenovanja oznacena.
function ChronicleCabinet({ cabinet }) {
  if (!cabinet?.length) return null;
  return (
    <div className="paper-cabinet">
      <h4>Sastav vlade</h4>
      <ul>
        {cabinet.map((entry) => (
          <li key={entry.label} className={`${entry.name ? '' : 'vacant'}${entry.isNew ? ' new' : ''}`}>
            <span className="paper-cabinet-post">{entry.label}</span>
            <span className="paper-cabinet-name">
              {entry.name ?? 'upraznjeno'}
              {entry.isNew && entry.name ? <em>novo</em> : null}
            </span>
            {entry.profile ? <small>{entry.profile}</small> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

function ChronicleCabinetToggle({ cabinet }) {
  if (!cabinet?.length) return null;
  return (
    <details className="paper-resolution-toggle">
      <summary>Sastav vlade</summary>
      <ChronicleCabinet cabinet={cabinet} />
    </details>
  );
}

export { ChronicleCabinetToggle };
export default ChronicleCabinet;
