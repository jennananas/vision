import { useEffect, useRef, useState } from "react";
import { isPage, type Page } from "../../../components/layout/navigation";
import { supabase } from "../../../lib/supabase";

export function useHiddenPages(userId: string) {
  const [hiddenPages, setHiddenPages] = useState<Page[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const saving = useRef(false);

  useEffect(() => {
    let active = true;
    const client = supabase;
    if (!client) {
      setLoadError("Supabase n’est pas configuré.");
      setIsLoading(false);
      return () => { active = false; };
    }

    void Promise.resolve(
      client.from("user_documents").select("payload")
        .eq("user_id", userId).eq("document_key", "hidden_pages").maybeSingle(),
    ).then(({ data, error }) => {
      if (!active) return;
      if (error) {
        setLoadError(error.message);
      } else if (data && (!Array.isArray(data.payload) || !data.payload.every(isPage))) {
        setLoadError("Impossible de lire les modules masqués du compte.");
      } else {
        setHiddenPages(data ? data.payload : []);
      }
      setIsLoading(false);
    }).catch((error: unknown) => {
      if (!active) return;
      setLoadError(error instanceof Error ? error.message : "Impossible de charger les modules masqués.");
      setIsLoading(false);
    });

    return () => { active = false; };
  }, [userId]);

  async function setPageHidden(page: Page, hidden: boolean) {
    const client = supabase;
    if (!client || saving.current || loadError) return false;
    const next = hidden
      ? [...new Set([...hiddenPages, page])]
      : hiddenPages.filter((item) => item !== page);
    saving.current = true;
    setIsSaving(true);
    setSaveError(null);
    try {
      const { error } = await client.from("user_documents").upsert(
        { user_id: userId, document_key: "hidden_pages", payload: next },
        { onConflict: "user_id,document_key" },
      );
      if (error) throw error;
      setHiddenPages(next);
      return true;
    } catch (error: unknown) {
      setSaveError(error instanceof Error ? error.message : "Impossible d’enregistrer les modules masqués.");
      return false;
    } finally {
      saving.current = false;
      setIsSaving(false);
    }
  }

  return { hiddenPages, isLoading, loadError, saveError, isSaving, setPageHidden };
}
