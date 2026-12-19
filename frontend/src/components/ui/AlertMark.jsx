// Znak greske oblikom: trougao sa uzvicnikom (REQ-SW-952). Tekst greske uvijek stoji pored njega.
function AlertMark() {
  return (
    <svg className="ui-alert-mark" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <path d="M8 1.8 15 14H1z" strokeLinejoin="round" />
      <path d="M8 6.2v4M8 11.4v1.2" />
    </svg>
  );
}

export default AlertMark;
