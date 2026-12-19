// Obavjestenje o ishodu akcije u donjem desnom uglu; greska ostaje dok se ne zatvori (REQ-SW-485).
function ArmyNoticeToast({ notice, onDismiss }) {
  if (!notice) return null;
  const isError = notice.tone === 'error';
  return (
    <div className={`army-notice ${isError ? 'is-error' : 'is-success'}`} role={isError ? 'alert' : 'status'}>
      <span className="army-notice-icon" aria-hidden="true">{isError ? '!' : '✓'}</span>
      <p>{notice.text}</p>
      <button type="button" className="army-notice-close" aria-label="Zatvori obavještenje" onClick={onDismiss}>×</button>
    </div>
  );
}

export default ArmyNoticeToast;
