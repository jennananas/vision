import type { Goal } from '../types/goal';

const STORAGE_KEY = 'petal-vision-board-goals-v1';

export const goalStorage = {
  load(): Goal[] | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as Goal[]) : null;
    } catch {
      return null;
    }
  },

  save(goals: Goal[]): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(goals));
  },
};
