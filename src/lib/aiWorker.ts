import { supabase } from "./supabase";

export async function requestAiWorker(body: object, signal?: AbortSignal): Promise<unknown> {
  const endpoint = import.meta.env.VITE_AI_WORKER_URL?.trim();
  if (!endpoint) throw new Error("La génération IA n’est pas encore configurée.");
  if (!supabase) throw new Error("Supabase n’est pas configuré.");
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  if (!data.session) throw new Error("Ta session a expiré. Reconnecte-toi.");
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session.access_token}` },
    body: JSON.stringify(body),
    signal,
  });
  if (!response.ok) throw new Error(`Le service IA est indisponible (erreur ${response.status}).`);
  try {
    return await response.json() as unknown;
  } catch {
    throw new Error("La réponse du service IA est invalide.");
  }
}
