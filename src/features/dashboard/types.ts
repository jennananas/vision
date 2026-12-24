export interface RoutineTask {
  id: string;
  title: string;
}

export interface Routine {
  id: string;
  name: string;
  start: string;
  end: string;
  tasks: RoutineTask[];
}

export interface DashboardTask {
  id: string;
  title: string;
  completed: boolean;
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

export function newId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
}

export function isRoutineActive(routine: Routine, time: string): boolean {
  return routine.start < routine.end
    ? time >= routine.start && time < routine.end
    : time >= routine.start || time < routine.end;
}
