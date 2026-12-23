import { useCallback, useEffect, useState } from 'react';
import { createSimulationWar, previewSimulationWar } from '../api/simulationWarsApi';

const EMPTY = Object.freeze({ preview: null, error: '', isLoading: false });

// Pregled i potvrda objave rata (REQ-SW-1392). Svaka promjena učesnika traži nov pregled, a odgovor za raniji izbor se
// odbacuje. Potvrda šalje otisak pregleda; ako se stanje u međuvremenu promijenilo, server vraća novi pregled umjesto rata.
function useWarDeclaration(simulationId, ownIds, opponentIds, onDeclared) {
  const [state, setState] = useState(EMPTY);
  const [isDeclaring, setIsDeclaring] = useState(false);
  const [notice, setNotice] = useState('');
  const [attempt, setAttempt] = useState(0);
  const selection = JSON.stringify([ownIds, opponentIds]);

  useEffect(() => {
    const [sideAParticipantIds, sideBParticipantIds] = JSON.parse(selection);
    if (!sideAParticipantIds.length || !sideBParticipantIds.length) {
      setState(EMPTY);
      return undefined;
    }
    let isActive = true;
    setState((current) => ({ ...current, error: '', isLoading: true }));
    previewSimulationWar(simulationId, { sideAParticipantIds, sideBParticipantIds }).then(
      (preview) => isActive && setState({ preview, error: '', isLoading: false }),
      (error) => isActive && setState({ preview: null, error: error.message, isLoading: false })
    );
    return () => {
      isActive = false;
    };
  }, [simulationId, selection, attempt]);

  const reload = useCallback(() => {
    setNotice('');
    setAttempt((value) => value + 1);
  }, []);

  const declare = async (names) => {
    const [sideAParticipantIds, sideBParticipantIds] = JSON.parse(selection);
    setIsDeclaring(true);
    setNotice('');
    try {
      const result = await createSimulationWar(simulationId, { ...names, sideAParticipantIds, sideBParticipantIds, previewKey: state.preview.key });
      onDeclared(result);
      return true;
    } catch (error) {
      setNotice(error.message);
      if (error.preview) setState({ preview: error.preview, error: '', isLoading: false });
      else if (error.status === 409) setAttempt((value) => value + 1);
      return Boolean(!error.preview && error.status !== 409);
    } finally {
      setIsDeclaring(false);
    }
  };

  return { ...state, notice, isDeclaring, declare, reload, clearNotice: () => setNotice('') };
}

export default useWarDeclaration;
