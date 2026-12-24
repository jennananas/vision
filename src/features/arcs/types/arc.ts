export interface ArcRule {
  id: string;
  name: string;
}

export interface ArcWeeklyRule extends ArcRule {
  frequency?: number;
}

export interface ArcReward {
  id: string;
  name: string;
  day: number;
}

export interface ArcNumericObjective {
  id: string;
  name: string;
  type?: "numeric";
  target: number;
  current: number;
  unit?: string;
}

export interface ArcBooleanObjective {
  id: string;
  name: string;
  type: "boolean";
  completed: boolean;
}

export type ArcObjective = ArcNumericObjective | ArcBooleanObjective;

export type ArcMode = "soft" | "hard";

export interface Arc {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  why: string;
  mode?: ArcMode;
  dailyRules: ArcRule[];
  weeklyRules: ArcWeeklyRule[];
  rewards: ArcReward[];
  objectives: ArcObjective[];
  dailyChecks: Record<string, string[]>;
  weeklyChecks: Record<string, string[]>;
  weeklyCounts?: Record<string, Record<string, number>>;
  weeklyDailyChecks?: Record<string, string[]>;
  status: "active" | "archived" | "completed";
  closedOn?: string;
}
