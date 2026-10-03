// Poruka posle UN akcije, sa zatvaranjem (REQ-SW-208).
function UnFeedbackBanner({ feedback, onDismiss }) {
  if (!feedback?.message) return null;
  const tone = feedback.tone === 'error' ? 'error' : 'success';
  return (
    <div className={`un-feedback is-${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      <span>{feedback.message}</span>
      <button type="button" className="un-feedback-close" onClick={onDismiss} aria-label="Zatvori poruku">×</button>
    </div>
  );
}

export default UnFeedbackBanner;
