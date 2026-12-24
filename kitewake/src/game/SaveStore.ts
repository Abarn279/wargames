import type { SaveData } from './Progress';

const STORAGE_KEY = 'kitewake.save.1';

/** Keeps one saved game in the browser. Storage may be blocked, in which case nothing is kept. */
export class SaveStore {
  load(): SaveData | null {
    try {
      const save = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as SaveData | null;
      return save?.flags ? save : null;
    } catch {
      return null;
    }
  }

  write(data: SaveData): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Private browsing or a full disk: the game carries on unsaved.
    }
  }

  clear(): void {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // As above.
    }
  }
}
