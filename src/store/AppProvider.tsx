import React from 'react';
import { ProductProvider } from './ProductContext';
import { ContainerProvider } from './ContainerContext';

export function AppProvider({ children }: { children: React.ReactNode }) {
  return (
    <ProductProvider>
      <ContainerProvider>
        {children}
      </ContainerProvider>
    </ProductProvider>
  );
}
