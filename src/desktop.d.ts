// Present only in the Electron desktop build (see electron/preload.cjs).
interface LuminDesktop {
  onMenuCommand(callback: (id: string) => void): () => void;
}

interface Window {
  luminDesktop?: LuminDesktop;
}
