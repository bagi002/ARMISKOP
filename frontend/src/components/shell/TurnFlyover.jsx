// Prigušene siluete ostaju iza sadržaja i ne predstavljaju jedinice partije.
function Plane() {
  return (
    <svg viewBox="0 0 120 64" aria-hidden="true">
      <path className="gs-plane-trail" d="M2 32h41M14 27h39M14 37h39" />
      <path className="gs-plane-shape" d="M45 29l-8-9h6l15 8h13l-9-18h6l21 18h15l11 4-11 4H89L68 54h-6l9-18H58l-15 8h-6l8-9-7-3Z" />
    </svg>
  );
}

function TurnFlyover() {
  return (
    <div className="gs-turn-sky" aria-hidden="true">
      <div className="gs-turn-flight gs-turn-flight-out">
        <Plane />
        <Plane />
      </div>
      <div className="gs-turn-flight gs-turn-flight-back"><Plane /></div>
    </div>
  );
}

export default TurnFlyover;
