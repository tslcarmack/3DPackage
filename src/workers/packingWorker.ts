import { solvePackingMulti } from '../utils/packingEngine';
import type { Container, PackingItem } from '../types';

self.onmessage = (e: MessageEvent<{ container: Container; items: PackingItem[] }>) => {
  const { container, items } = e.data;
  const plan = solvePackingMulti(container, items);
  self.postMessage(plan);
};
