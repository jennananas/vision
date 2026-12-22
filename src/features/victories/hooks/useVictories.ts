import { useUserDocument } from "../../../hooks/useUserDocument";
import type { Victory } from "../types/victory";

const EMPTY_VICTORIES: Victory[] = [];

const createId = () =>
  globalThis.crypto?.randomUUID?.() ??
  `victory-${Date.now()}-${Math.random()}`;

export function useVictories(userId: string) {
  const { data: victories, setData: setVictories, error, isLoading } =
    useUserDocument<Victory[]>(userId, "victories", EMPTY_VICTORIES);

  function addVictory(text: string) {
    const victory: Victory = {
      id: createId(),
      text: text.trim(),
      createdAt: new Date().toISOString(),
    };
    setVictories((current) => [...current, victory]);
  }

  return { victories, addVictory, error, isLoading };
}
