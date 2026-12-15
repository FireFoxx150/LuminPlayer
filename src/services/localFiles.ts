// Local files reach the renderer as blob: URLs, which mpv cannot open. This maps each blob URL
// to the file's real path, as resolved by the desktop shell.
const pathsByBlobUrl = new Map<string, string>();

export function createLocalFileUrl(file: File): string {
  const url = URL.createObjectURL(file);
  const path = window.luminDesktop?.getPathForFile(file);
  if (path) pathsByBlobUrl.set(url, path);
  return url;
}

export function localFilePath(url: string): string | undefined {
  return pathsByBlobUrl.get(url);
}

export function forgetLocalFile(url: string): void {
  pathsByBlobUrl.delete(url);
  URL.revokeObjectURL(url);
}
