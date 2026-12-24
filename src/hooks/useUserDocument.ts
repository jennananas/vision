import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { supabase } from "../lib/supabase";

export type UserDocumentKey =
  | "goals"
  | "victories"
  | "pixel_grids"
  | "pixel_palettes"
  | "arcs"
  | "wall_quote";

interface UserDocumentState<T> {
  data: T;
  setData: Dispatch<SetStateAction<T>>;
  isLoading: boolean;
  error: string | null;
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
    let active = true;
    const timer = window.setTimeout(() => {
      void Promise.resolve(
        client.from("user_documents").upsert(
          {
            user_id: userId,
            document_key: documentKey,
            payload: data,
          },
          { onConflict: "user_id,document_key" },
        ),
      )
        .then(({ error: saveError }) => {
          if (!active) return;
          setError(saveError?.message ?? null);
        })
        .catch((saveError: unknown) => {
          if (!active) return;
          setError(
            saveError instanceof Error
              ? saveError.message
              : "Impossible d’enregistrer les données du compte.",
          );
        });
    }, 250);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [data, documentKey, isLoaded, userId]);

  return { data, setData, isLoading, error };
}
