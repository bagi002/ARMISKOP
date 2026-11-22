import { useEffect, useRef } from 'react';
import { useToast } from '../components/ui';
import { resolveActionToasts } from '../utils/actionToastUi';

// Ishod akcije (notice/error iz hook-a stranice) prikazuje se kao Toast umjesto poruke u stranici (REQ-SW-592).
function useActionToasts({ notice = '', error = '' }, options) {
  const { notify } = useToast();
  const previous = useRef({ notice: '', error: '' });
  useEffect(() => {
    resolveActionToasts(previous.current, { notice, error }, options).forEach((toast) => notify(toast));
    previous.current = { notice, error };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notice, error, notify]);
}

export default useActionToasts;
