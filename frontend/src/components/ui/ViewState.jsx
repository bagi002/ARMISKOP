import { resolveViewState } from '../../utils/uiKit';
import EmptyState from './EmptyState';
import ErrorState from './ErrorState';
import LoadingState from './LoadingState';

// Jedan obrazac za ucitavanje, gresku, prazno i sadrzaj (REQ-SW-952). `hasData` znaci da su podaci bar jednom stigli:
// tada osvjezavanje i njegova greska ne sklanjaju sadrzaj. `empty` su svojstva za EmptyState; `children` moze biti
// funkcija, pa se sadrzaj racuna tek kad podaci postoje.
function ViewState({ isLoading = false, error, hasData = false, isEmpty = false, loadingMessage, errorTitle, onRetry, empty, className = '', children }) {
  const state = resolveViewState({ isLoading, error, hasData, isEmpty });
  if (state === 'error') return <ErrorState title={errorTitle} message={error} onRetry={onRetry} isRetrying={isLoading} />;
  if (state === 'loading') return <LoadingState message={loadingMessage} />;
  return (
    <div className={`ui-view ${className}`.trim()} aria-busy={isLoading || undefined}>
      {error ? <ErrorState compact title={errorTitle} message={error} onRetry={onRetry} isRetrying={isLoading} /> : null}
      {state === 'empty' ? <EmptyState title="Nema podataka" {...empty} /> : typeof children === 'function' ? children() : children}
    </div>
  );
}

export default ViewState;
