import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { supabase } from "../lib/supabase";

export type UserDocumentKey =
  | "goals"
  | "victories"
  | "pixel_grids"
  | "pixel_palettes"
  | "arcs"
  | "wishlist"
  | "routines"
  | "dashboard"
  | "diet_journal"
  | "navigation_order"
  | "wall_quote";

interface UserDocumentState<T> {
  data: T;
  setData: Dispatch<SetStateAction<T>>;
  isLoading: boolean;
  isLoaded: boolean;
  error: string | null;
  retrySave: () => void;
  saveNow: (value: T) => Promise<boolean>;
}

export function useUserDocument<T>(
  userId: string,
  documentKey: UserDocumentKey,
  initialValue: T,
): UserDocumentState<T> {
  const [data, setData] = useState(initialValue);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [saveRevision, setSaveRevision] = useState(0);
  const saveQueue = useRef<Promise<void>>(Promise.resolve());
  const saveTimer = useRef<number | null>(null);
  const alreadySaved = useRef<T | undefined>(undefined);

  useEffect(() => {
    let active = true;
    const client = supabase;
    setIsLoading(true);
    setIsLoaded(false);
    setError(null);

    if (!client) {
      setError("Supabase n’est pas configuré.");
      setIsLoading(false);
      return () => {
        active = false;
      };
    }

    void Promise.resolve(
      client
        .from("user_documents")
        .select("payload")
        .eq("user_id", userId)
        .eq("document_key", documentKey)
        .maybeSingle(),
    )
      .then(({ data: row, error: loadError }) => {
        if (!active) return;
        if (loadError) {
          setError(loadError.message);
          setIsLoading(false);
          return;
        }

        setData(row ? (row.payload as T) : initialValue);
        setIsLoaded(true);
        setIsLoading(false);
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Impossible de charger les données du compte.",
        );
        setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [documentKey, initialValue, userId]);

  useEffect(() => {
    const client = supabase;
    if (!isLoaded || !client) return;
    if (alreadySaved.current === data) {
      alreadySaved.current = undefined;
      return;
    }
    let active = true;
    const timer = window.setTimeout(() => {
      saveTimer.current = null;
      saveQueue.current = saveQueue.current.then(async () => {
        if (!active) return;
        try {
          const { error: saveError } = await client.from("user_documents").upsert(
            {
              user_id: userId,
              document_key: documentKey,
              payload: data,
            },
            { onConflict: "user_id,document_key" },
          );
          if (active) setError(saveError?.message ?? null);
        } catch (saveError: unknown) {
          if (active) {
            setError(
              saveError instanceof Error
                ? saveError.message
                : "Impossible d’enregistrer les données du compte.",
            );
          }
        }
      });
    }, 250);
    saveTimer.current = timer;

    return () => {
      active = false;
      window.clearTimeout(timer);
      if (saveTimer.current === timer) saveTimer.current = null;
    };
  }, [data, documentKey, isLoaded, saveRevision, userId]);

  async function saveNow(value: T): Promise<boolean> {
    const client = supabase;
    if (!client || !isLoaded) {
      setError("Impossible d’enregistrer les données du compte.");
      return false;
    }
    const hadPendingSave = saveTimer.current !== null;
    if (saveTimer.current !== null) {
      window.clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }
    let saved = false;
    const operation = saveQueue.current.then(async () => {
      try {
        const { error: saveError } = await client.from("user_documents").upsert(
          { user_id: userId, document_key: documentKey, payload: value },
          { onConflict: "user_id,document_key" },
        );
        if (saveError) {
          setError(saveError.message);
          return;
        }
        saved = true;
        setError(null);
      } catch (saveError: unknown) {
        setError(saveError instanceof Error ? saveError.message : "Impossible d’enregistrer les données du compte.");
      }
    });
    saveQueue.current = operation;
    await operation;
    if (saved) {
      alreadySaved.current = value;
      setData(value);
    } else if (hadPendingSave) {
      setSaveRevision((revision) => revision + 1);
    }
    return saved;
  }

  return { data, setData, isLoading, isLoaded, error, retrySave: () => setSaveRevision((revision) => revision + 1), saveNow };
}
