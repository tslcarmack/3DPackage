export type RotationRule = 'all' | 'horizontal-only' | 'no-rotation';

export type ContainerType = 'shipping-container' | 'box' | 'pallet';

export interface Product {
  id: string;
  code: string;
  name: string;
  length: number;
  width: number;
  height: number;
  color: string;
  allowRotation: RotationRule;
}

export interface Container {
  id: string;
  name: string;
  type: ContainerType;
  innerLength: number;
  innerWidth: number;
  innerHeight: number;
}

export interface PackingItem {
  product: Product;
  quantity: number;
}

export interface Placement {
  product: Product;
  x: number;
  y: number;
  z: number;
  placedLength: number;
  placedWidth: number;
  placedHeight: number;
  sequence: number;
}

export interface UnplacedItem {
  product: Product;
  quantity: number;
}

export interface PackingResult {
  container: Container;
  placements: Placement[];
  unplacedItems: UnplacedItem[];
  utilization: number;
  totalPlaced: number;
  totalUnplaced: number;
}

export interface PackingPlan {
  id: string;
  name: string;
  createdAt: string;
  container: Container;
  items: PackingItem[];
  results: PackingResult[];
  totalItems: number;
  totalPlaced: number;
  totalUnplaced: number;
  totalContainers: number;
  overallUtilization: number;
}

export interface ContainerTemplate {
  name: string;
  type: ContainerType;
  innerLength: number;
  innerWidth: number;
  innerHeight: number;
}
