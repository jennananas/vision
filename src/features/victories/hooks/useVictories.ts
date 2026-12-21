import { useEffect, useState } from "react";
import { victoryStorage } from "../services/victoryStorage";
import type { Victory } from "../types/victory";

const createId = () =>
  globalThis.crypto?.randomUUID?.() ??
  `victory-${Date.now()}-${Math.random()}`;

export function useVictories() {
  const [victories, setVictories] = useState<Victory[]>(
    () => victoryStorage.load() ?? [],
  );

  useEffect(() => {
    victoryStorage.save(victories);
  }, [victories]);

  function addVictory(text: string) {
    const victory: Victory = {
      id: createId(),
      text: text.trim(),
      createdAt: new Date().toISOString(),
    };
    setVictories((current) => [...current, victory]);
  }

  return { victories, addVictory };
}
