import { describeLoadFailure } from '../utils/loadFailureUi';
import { ErrorState } from './ui';

// Neuspjelo prvo učitavanje registra ili dosijea (REQ-SW-1205): "Pokušaj ponovo" samo za prolaznu grešku, a `action`
// (povratak) uvijek.
function LoadFailureState({ error, texts, onRetry, isRetrying, action }) {
  const failure = describeLoadFailure(error, texts);
  return (
    <ErrorState title={failure.title} message={failure.message} action={action}
      onRetry={failure.canRetry ? onRetry : undefined} isRetrying={isRetrying} />
  );
}

export default LoadFailureState;
