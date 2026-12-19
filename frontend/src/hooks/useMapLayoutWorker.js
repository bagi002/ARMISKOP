import { useEffect, useRef, useState } from 'react';
import { computeLayoutResult } from '../utils/mapLayoutCompute.js';

function createLayoutWorker() {
  if (typeof Worker === 'undefined') return null;
  try {
    return new Worker(new URL('../workers/mapLayoutWorker.js', import.meta.url), { type: 'module' });
  } catch {
    return null;
  }
}

// Racuna raspored u pozadini; dok traje racunanje, cuva se samo poslednji
// zahtev, pa prevlacenje ostaje glatko i na velikim mapama.
function useMapLayoutWorker(request) {
  const workerRef = useRef(null);
  const busyRef = useRef(false);
  const pendingRef = useRef(null);
  const sequenceRef = useRef(0);
  const keyByIdRef = useRef(new Map());
  const [result, setResult] = useState(null);
  const [failure, setFailure] = useState({ message: '', requestKey: '' });
  const [isComputing, setIsComputing] = useState(false);

  useEffect(() => {
    const worker = createLayoutWorker();
    workerRef.current = worker;
    busyRef.current = false;
    pendingRef.current = null;
    if (!worker) return undefined;

    worker.onmessage = (event) => {
      busyRef.current = false;
      const answeredKey = keyByIdRef.current.get(event.data.id) ?? '';
      setFailure({ message: event.data.error ?? '', requestKey: answeredKey });
      if (!event.data.error) setResult({ ...event.data.result, requestKey: answeredKey });
      keyByIdRef.current.delete(event.data.id);
      const next = pendingRef.current;
      pendingRef.current = null;
      if (next) {
        busyRef.current = true;
        worker.postMessage(next);
      } else {
        setIsComputing(false);
      }
    };
    // Radnik koji se ne učita ili padne ne šalje odgovor, pa bi računanje izgledalo kao da traje zauvijek.
    worker.onerror = () => {
      busyRef.current = false;
      pendingRef.current = null;
      setFailure({ message: 'Raspored mape nije izračunat.', requestKey: [...keyByIdRef.current.values()].at(-1) ?? '' });
      keyByIdRef.current.clear();
      setIsComputing(false);
    };
    return () => {
      worker.terminate();
      workerRef.current = null;
    };
  }, []);

  const requestKey = request ? JSON.stringify(request) : '';

  useEffect(() => {
    if (!request) return;
    sequenceRef.current += 1;
    const message = { id: sequenceRef.current, request };
    keyByIdRef.current.set(message.id, requestKey);
    setIsComputing(true);
    const worker = workerRef.current;

    if (!worker) {
      try {
        setResult({ ...computeLayoutResult(request), requestKey });
        setFailure({ message: '', requestKey });
      } catch (computeError) {
        setFailure({ message: computeError.message, requestKey });
      }
      setIsComputing(false);
      return;
    }

    if (busyRef.current) {
      if (pendingRef.current) keyByIdRef.current.delete(pendingRef.current.id);
      pendingRef.current = message;
      return;
    }
    busyRef.current = true;
    worker.postMessage(message);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey]);

  return { result, error: failure.message, errorKey: failure.requestKey, isComputing, requestKey };
}

export default useMapLayoutWorker;
