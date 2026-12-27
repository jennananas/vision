import { supabase } from "./supabase";

interface GenerateStepsInput {
  type: "goal" | "project";
  title: string;
  description: string;
  stepsText: string;
  remaining: number;
}

interface GenerateStepsResult {
  before: string[];
  after: string[];
}

export function toLines(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

export async function generateSteps({
  type,
  title,
  description,
  stepsText,
  remaining,
}: GenerateStepsInput): Promise<GenerateStepsResult> {
  // Si TypeScript signale que supabase peut être null, ce test le couvre aussi.
  const session = (await supabase?.auth.getSession())?.data.session;
  if (!session) throw new Error("Connexion requise.");

  const url: string | undefined = import.meta.env.VITE_AI_WORKER_URL;
  if (!url) throw new Error("Service IA non configuré.");

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${session.access_token}`,
    },
    body: JSON.stringify({
      action: "generate_steps",
      entry: { type, title, description, steps: toLines(stepsText), remaining },
    }),
  });

  const result = (await response.json().catch(() => null)) as
    | (Partial<GenerateStepsResult> & { error?: string })
    | null;

  if (!response.ok) {
    throw new Error(result?.error ?? `Erreur ${response.status}.`);
  }
  if (!Array.isArray(result?.before) || !Array.isArray(result?.after)) {
    throw new Error("Réponse du service IA invalide.");
  }

  return { before: result.before, after: result.after };
}