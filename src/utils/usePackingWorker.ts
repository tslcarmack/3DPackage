import { useState, useCallback, useRef } from 'react';
import { Container, PackingItem, PackingPlan } from '../types';

export function usePackingWorker() {
  const [loading, setLoading] = useState(false);
  const [plan, setPlan] = useState<PackingPlan | null>(null);
  const workerRef = useRef<Worker | null>(null);

  const runPacking = useCallback((container: Container, items: PackingItem[]) => {
    setLoading(true);
    setPlan(null);

    if (workerRef.current) {
      workerRef.current.terminate();
    }

    const worker = new Worker(
      new URL('../workers/packingWorker.ts', import.meta.url),
      { type: 'module' }
    );
    workerRef.current = worker;

    worker.onmessage = (e: MessageEvent<PackingPlan>) => {
      setPlan(e.data);
      setLoading(false);
      worker.terminate();
      workerRef.current = null;
    };

    worker.onerror = () => {
      setLoading(false);
      worker.terminate();
      workerRef.current = null;
    };

    worker.postMessage({ container, items });
  }, []);

  const clearPlan = useCallback(() => setPlan(null), []);

  return { loading, plan, runPacking, clearPlan };
}
