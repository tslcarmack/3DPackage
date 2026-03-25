import React, { createContext, useContext, useReducer, useEffect } from 'react';
import { Product } from '../types';
import { loadFromStorage, saveToStorage, generateId } from '../utils/storage';

const STORAGE_KEY = 'bin-packing-products';

type ProductAction =
  | { type: 'ADD'; payload: Omit<Product, 'id'> }
  | { type: 'UPDATE'; payload: Product }
  | { type: 'DELETE'; payload: string }
  | { type: 'IMPORT'; payload: Product[] };

interface ProductState {
  products: Product[];
}

function productReducer(state: ProductState, action: ProductAction): ProductState {
  switch (action.type) {
    case 'ADD':
      return { products: [...state.products, { ...action.payload, id: generateId() }] };
    case 'UPDATE':
      return {
        products: state.products.map((p) =>
          p.id === action.payload.id ? action.payload : p
        ),
      };
    case 'DELETE':
      return { products: state.products.filter((p) => p.id !== action.payload) };
    case 'IMPORT':
      return { products: action.payload };
    default:
      return state;
  }
}

interface ProductContextValue {
  products: Product[];
  addProduct: (product: Omit<Product, 'id'>) => void;
  updateProduct: (product: Product) => void;
  deleteProduct: (id: string) => void;
  importProducts: (products: Product[]) => void;
}

const ProductContext = createContext<ProductContextValue | null>(null);

export function ProductProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(productReducer, { products: [] }, () => ({
    products: loadFromStorage<Product[]>(STORAGE_KEY, []),
  }));

  useEffect(() => {
    saveToStorage(STORAGE_KEY, state.products);
  }, [state.products]);

  const value: ProductContextValue = {
    products: state.products,
    addProduct: (product) => dispatch({ type: 'ADD', payload: product }),
    updateProduct: (product) => dispatch({ type: 'UPDATE', payload: product }),
    deleteProduct: (id) => dispatch({ type: 'DELETE', payload: id }),
    importProducts: (products) => dispatch({ type: 'IMPORT', payload: products }),
  };

  return <ProductContext.Provider value={value}>{children}</ProductContext.Provider>;
}

export function useProducts() {
  const ctx = useContext(ProductContext);
  if (!ctx) throw new Error('useProducts must be used within ProductProvider');
  return ctx;
}
