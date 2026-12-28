import { addDays } from "../arcs/services/arcDates";

export type TaskFrequency =
  | { kind: "daily" }
  | { kind: "weekly"; weekday: number }
  | { kind: "interval"; days: number };

export interface RoutineTask {
  id: string;
  title: string;
  frequency?: TaskFrequency;
}

interface RoutineBase {
  id: string;
  name: string;
  tasks: RoutineTask[];
}

export interface TimeblockRoutine extends RoutineBase {
  type?: "timeblock";
  start: string;
  end: string;
}

export interface FrequencyRoutine extends RoutineBase {
  type: "frequency";
}

export type Routine = TimeblockRoutine | FrequencyRoutine;

export interface DashboardTask {
  id: string;
  title: string;
  completed: boolean;
  /** Jours (AAAA-MM-JJ) pour lesquels la tâche fait partie du top 3. */
  priorityDates?: string[];
}

export interface DashboardNote {
  id: string;
  text: string;
  createdAt: string;
}

export interface DashboardData {
  tasks: DashboardTask[];
  notes: DashboardNote[];
  routineChecks: Record<string, string[]>;
}

export const EMPTY_ROUTINES: Routine[] = [];
export const EMPTY_DASHBOARD: DashboardData = { tasks: [], notes: [], routineChecks: {} };

export function setRoutineTaskChecked(checks: Record<string, string[]>, date: string, taskId: string, checked: boolean): Record<string, string[]> {
  const existing = checks[date] ?? [];
  return { ...checks, [date]: checked ? [...new Set([...existing, taskId])] : existing.filter((id) => id !== taskId) };
}

export function newId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
}

export function isRoutineActive(routine: Routine, time: string): boolean {
  if (routine.type === "frequency") return false;
  return routine.start < routine.end
    ? time >= routine.start && time < routine.end
    : time >= routine.start || time < routine.end;
}

export function isFrequencyTaskDue(task: RoutineTask, today: string, checks: Record<string, string[]>): boolean {
  if ((checks[today] ?? []).includes(task.id)) return true;
  const frequency = task.frequency ?? { kind: "daily" };
  if (frequency.kind === "daily") return true;
  if (frequency.kind === "weekly") {
    return new Date(`${today}T12:00:00`).getDay() === frequency.weekday;
  }
  const lastCompleted = Object.keys(checks)
    .filter((date) => date < today && checks[date].includes(task.id))
    .sort()
    .at(-1);
  return !lastCompleted || today >= addDays(lastCompleted, frequency.days);
}

export function routineTimeblocksOverlap(
  first: Pick<TimeblockRoutine, "start" | "end">,
  second: Pick<TimeblockRoutine, "start" | "end">,
): boolean {
  function ranges({ start, end }: Pick<TimeblockRoutine, "start" | "end">): [number, number][] {
    const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
    const from = minutes(start);
    const to = minutes(end);
    if (from === to) return [];
    return from < to ? [[from, to]] : [[from, 1440], [0, to]];
  }
  return ranges(first).some(([start, end]) =>
    ranges(second).some(([otherStart, otherEnd]) => start < otherEnd && otherStart < end),
  );
}
