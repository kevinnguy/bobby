import {
  createContext,
  type ComponentType,
  type PropsWithChildren,
  useContext,
  useMemo,
  useState,
} from 'react';

export type GeneratedRootComponent = ComponentType<Record<string, never>>;

export type GeneratedBundleArtifact = {
  fileName: string;
  uri: string;
  nativePath: string;
  latestNativePath: string;
};

export type RenderedGeneratedApp = {
  appId: string;
  appName: string;
  root: GeneratedRootComponent;
  bundleArtifact: GeneratedBundleArtifact | null;
  renderedAt: string;
};

type MicroMetroRenderState = {
  renderedApp: RenderedGeneratedApp | null;
  setRenderedApp: (app: RenderedGeneratedApp | null) => void;
};

const MicroMetroRenderContext = createContext<MicroMetroRenderState | null>(null);

export function MicroMetroRenderProvider({ children }: PropsWithChildren) {
  const [renderedApp, setRenderedApp] = useState<RenderedGeneratedApp | null>(null);
  const value = useMemo(() => ({ renderedApp, setRenderedApp }), [renderedApp]);

  return (
    <MicroMetroRenderContext.Provider value={value}>{children}</MicroMetroRenderContext.Provider>
  );
}

export function useMicroMetroRenderState(): MicroMetroRenderState {
  const value = useContext(MicroMetroRenderContext);
  if (value == null) {
    throw new Error('useMicroMetroRenderState must be used inside MicroMetroRenderProvider.');
  }

  return value;
}
