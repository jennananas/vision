import type { DashboardData } from "./types";

/** Stades et paliers proposés, encore à valider. */
export const MASCOT_STAGES = [
  { name: "Œuf", wins: 0 },
  { name: "Éclosion", wins: 5 },
  { name: "Têtard", wins: 15 },
  { name: "Explorateur", wins: 30 },
  { name: "Bourgeons", wins: 50 },
  { name: "Floraison", wins: 75 },
  { name: "Nénuphar", wins: 105 },
  { name: "Gardien de l’année", wins: 140 },
];

/** Une réussite = une tâche terminée ou un rituel coché. */
export function countWins({ tasks, routineChecks }: DashboardData) {
  return tasks.filter((task) => task.completed).length
    + Object.values(routineChecks).reduce((total, ids) => total + ids.length, 0);
}

export function mascotProgress(wins: number) {
  const index = MASCOT_STAGES.reduce((found, stage, position) => wins >= stage.wins ? position : found, 0);
  const next = MASCOT_STAGES[index + 1];
  return { index, stage: MASCOT_STAGES[index], next, remaining: next ? next.wins - wins : 0 };
}
