// Sta ministar radi (✓) i sta ne radi (✗), obicnim recenicama.
function DirectiveRuleList({ does, doesNot }) {
  return (
    <ul className="ind-rules">
      {does.map((text) => <li key={`do-${text}`} className="does"><span aria-hidden="true">✓</span>{text}</li>)}
      {doesNot.map((text) => <li key={`not-${text}`} className="does-not"><span aria-hidden="true">✗</span>{text}</li>)}
    </ul>
  );
}

export default DirectiveRuleList;
