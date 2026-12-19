// Samo čitanje: razlog je ispisan, ne samo sakrivena radnja (REQ-SW-1284).
function ReadOnlyNote({ children }) {
  return (
    <p className="ks-readonly">
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 7V5a4 4 0 0 1 8 0v2h1v8H3V7zm2 0h4V5a2 2 0 0 0-4 0z" /></svg>
      <span><strong>Samo pregled.</strong> {children}</span>
    </p>
  );
}

export default ReadOnlyNote;
