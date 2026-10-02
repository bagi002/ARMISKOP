import { useState } from 'react';

// GM izmene kompanije: svaka akcija vraca osvezenu karticu firme (REQ-SW-173).
function useCompanyEditor(setDetail, onIndustryChanged) {
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const run = async (action, successMessage) => {
    try {
      setIsBusy(true);
      setError('');
      setMessage('');
      const result = await action();
      if (result?.company) setDetail(result);
      setMessage(successMessage);
      onIndustryChanged?.();
      return true;
    } catch (actionError) {
      setError(actionError.message);
      return false;
    } finally {
      setIsBusy(false);
    }
  };

  const fail = (text) => {
    setMessage('');
    setError(text);
  };

  return { isBusy, error, message, run, fail };
}

export default useCompanyEditor;
