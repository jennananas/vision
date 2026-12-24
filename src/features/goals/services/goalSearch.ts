import type { Goal } from "../types/goal";

function normalizeSearch(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("fr");
}

export function searchGoals(goals: Goal[], query: string): Goal[] {
  const search = normalizeSearch(query.trim());
  if (!search) return goals;

  return goals.filter((goal) =>
    [goal.title, goal.description].some((text) =>
      normalizeSearch(text).includes(search),
    ),
  );
}
