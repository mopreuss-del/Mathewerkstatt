import {createContext, useContext} from 'react';
import type {Solid3DSpec} from '../types/math';

interface SolidExplorerContextValue {
  openInExplorer: (spec: Solid3DSpec) => void;
}

const SolidExplorerContext = createContext<SolidExplorerContextValue | null>(null);

export const SolidExplorerProvider = SolidExplorerContext.Provider;

export function useSolidExplorerNav(): SolidExplorerContextValue | null {
  return useContext(SolidExplorerContext);
}
