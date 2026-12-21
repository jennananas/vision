import type { Victory } from "../types/victory";

const STORAGE_KEY = "petal-vision-board-victories-v1";

export const victoryStorage = {
  load(): Victory[] | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as Victory[]) : null;
    } catch {
      return null;
    }
  },

  save(victories: Victory[]): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(victories));
  },
};
