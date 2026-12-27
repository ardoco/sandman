import { listen } from "@tauri-apps/api/event";
import { isPreviewMode, previewListen } from "./previewMock";

export async function listenEvent<T>(event: string, handler: (payload: T) => void): Promise<() => void> {
  if (isPreviewMode()) return previewListen<T>(event, handler);
  return listen<T>(event, (e) => handler(e.payload));
}
