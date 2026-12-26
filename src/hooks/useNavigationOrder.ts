import { useEffect, useState } from "react";
import { navigationItems, normalizeNavigationOrder, type Page } from "../components/layout/navigation";
import { supabase } from "../lib/supabase";

export function useNavigationOrder(userId: string) {
  const defaultOrder = navigationItems.map(({ page }) => page);
  const [navigationOrder, setNavigationOrder] = useState<Page[]>(defaultOrder);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    let active = true;
    const client = supabase;
    if (!client) {
      setError("Supabase n’est pas configuré.");
      setIsLoading(false);
      return () => { active = false; };
    }

    void client
      .from("user_documents")
      .select("payload")
      .eq("user_id", userId)
      .eq("document_key", "navigation_order")
      .maybeSingle()
      .then(({ data, error: loadError }) => {
        if (!active) return;
        if (loadError) setError(loadError.message);
        else setNavigationOrder(normalizeNavigationOrder(data?.payload));
        setIsLoading(false);
      }, (loadError: unknown) => {
        if (!active) return;
        setError(loadError instanceof Error ? loadError.message : "Impossible de charger l’ordre de navigation.");
        setIsLoading(false);
      });
    return () => { active = false; };
  }, [userId]);

  async function saveNavigationOrder(next: Page[]) {
    const normalized = normalizeNavigationOrder(next);
    setNavigationOrder(normalized);
    const client = supabase;
    if (!client) {
      setError("Impossible d’enregistrer l’ordre de navigation.");
      return false;
    }
    setIsSaving(true);
    setError(null);
    try {
      const { error: saveError } = await client
        .from("user_documents")
        .upsert(
          { user_id: userId, document_key: "navigation_order", payload: normalized },
          { onConflict: "user_id,document_key" },
        );
      if (saveError) {
        setError(saveError.code === "23514" && saveError.message.includes("user_documents_document_key_check")
          ? "L’ordre n’a pas été enregistré : applique la migration Supabase 202612240007_navigation_order.sql, puis réessaie."
          : saveError.message);
        return false;
      }
      return true;
    } catch (saveError: unknown) {
      setError(saveError instanceof Error ? saveError.message : "Impossible d’enregistrer l’ordre de navigation.");
      return false;
    } finally {
      setIsSaving(false);
    }
  }

  return { navigationOrder, isLoading, error, isSaving, saveNavigationOrder };
}
