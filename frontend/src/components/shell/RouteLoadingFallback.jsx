import { LoadingState } from '../ui';

// Stanje učitavanja dijela koda ekrana u stilu postojećeg Komandnog stola (REQ-SW-1404, #925).
function RouteLoadingFallback({ message = 'Učitavanje ekrana…' }) {
  return (
    <div className="ks-route-loading">
      <LoadingState message={message} />
    </div>
  );
}

export default RouteLoadingFallback;
