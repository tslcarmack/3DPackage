import React, { createContext, useContext, useReducer, useEffect } from 'react';
import { Container } from '../types';
import { loadFromStorage, saveToStorage, generateId } from '../utils/storage';

const STORAGE_KEY = 'bin-packing-containers';

type ContainerAction =
  | { type: 'ADD'; payload: Omit<Container, 'id'> }
  | { type: 'UPDATE'; payload: Container }
  | { type: 'DELETE'; payload: string }
  | { type: 'IMPORT'; payload: Container[] };

interface ContainerState {
  containers: Container[];
}

function containerReducer(state: ContainerState, action: ContainerAction): ContainerState {
  switch (action.type) {
    case 'ADD':
      return { containers: [...state.containers, { ...action.payload, id: generateId() }] };
    case 'UPDATE':
      return {
        containers: state.containers.map((c) =>
          c.id === action.payload.id ? action.payload : c
        ),
      };
    case 'DELETE':
      return { containers: state.containers.filter((c) => c.id !== action.payload) };
    case 'IMPORT':
      return { containers: action.payload };
    default:
      return state;
  }
}

interface ContainerContextValue {
  containers: Container[];
  addContainer: (container: Omit<Container, 'id'>) => void;
  updateContainer: (container: Container) => void;
  deleteContainer: (id: string) => void;
  importContainers: (containers: Container[]) => void;
}

const ContainerContext = createContext<ContainerContextValue | null>(null);

export function ContainerProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(containerReducer, { containers: [] }, () => ({
    containers: loadFromStorage<Container[]>(STORAGE_KEY, []),
  }));

  useEffect(() => {
    saveToStorage(STORAGE_KEY, state.containers);
  }, [state.containers]);

  const value: ContainerContextValue = {
    containers: state.containers,
    addContainer: (container) => dispatch({ type: 'ADD', payload: container }),
    updateContainer: (container) => dispatch({ type: 'UPDATE', payload: container }),
    deleteContainer: (id) => dispatch({ type: 'DELETE', payload: id }),
    importContainers: (containers) => dispatch({ type: 'IMPORT', payload: containers }),
  };

  return <ContainerContext.Provider value={value}>{children}</ContainerContext.Provider>;
}

export function useContainers() {
  const ctx = useContext(ContainerContext);
  if (!ctx) throw new Error('useContainers must be used within ContainerProvider');
  return ctx;
}
