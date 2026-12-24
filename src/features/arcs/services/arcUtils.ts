import type { Arc, ArcObjective, ArcRule, ArcWeeklyRule } from "../types/arc";
import { addDays, arcDuration, daysBetween, weekKey } from "./arcDates";

export interface WeeklyRuleDraft extends ArcRule {
  frequency: string;
}

export interface ObjectiveDraft {
  id: string;
  name: string;
  type: "numeric" | "boolean";
  target: string;
  unit: string;
}

export function newObjectiveDraft(): ObjectiveDraft {
  return { id: createArcId(), name: "", type: "numeric", target: "", unit: "" };
}

export function prepareObjective(draft: ObjectiveDraft):
  | { ok: true; value: ArcObjective }
  | { ok: false; error: string } {
  if (
    !draft.name.trim() ||
    (draft.type === "numeric" &&
      (!draft.target.trim() || !Number.isFinite(Number(draft.target)) || Number(draft.target) <= 0))
  ) {
    return { ok: false, error: "Chaque objectif doit avoir un nom et, s’il est chiffré, une cible supérieure à zéro." };
  }
  return {
    ok: true,
    value: draft.type === "boolean"
      ? { id: draft.id, name: draft.name.trim(), type: "boolean", completed: false }
      : { id: draft.id, name: draft.name.trim(), type: "numeric", target: Number(draft.target), current: 0, unit: draft.unit.trim() },
  };
}

export function getRuleError(daily: ArcRule[], weekly: WeeklyRuleDraft[]): string {
  if (daily.some((rule) => !rule.name.trim()) || weekly.some((rule) => !rule.name.trim())) {
    return "Donne un nom à chaque règle ou retire les règles vides.";
  }
  if (weekly.some((rule) => !Number.isSafeInteger(Number(rule.frequency)) || Number(rule.frequency) < 1)) {
    return "Indique une fréquence entière d’au moins une fois par semaine pour chaque règle hebdomadaire.";
  }
  return "";
}

export function prepareWeeklyRules(rules: WeeklyRuleDraft[]): ArcWeeklyRule[] {
  return rules.map((rule) => ({
    ...rule,
    name: rule.name.trim(),
    frequency: Number(rule.frequency),
  }));
}

export function createArcId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `arc-${Date.now()}-${Math.random()}`;
}

export function getWeeklyCount(arc: Arc, week: string, rule: ArcWeeklyRule): number {
  return arc.weeklyCounts?.[week]?.[rule.id] ??
    (arc.weeklyChecks[week]?.includes(rule.id) ? 1 : 0);
}

export function getMascotProgress(arc: Arc, checked: number) {
  const duration = arcDuration(arc.startDate, arc.endDate);
  const weeks = daysBetween(weekKey(arc.startDate), weekKey(arc.endDate)) / 7 + 1;
  const total = duration * arc.dailyRules.length +
    weeks * arc.weeklyRules.reduce((sum, rule) => sum + (rule.frequency ?? 1), 0);
  const stage = total ? Math.min(4, Math.floor((checked / total) * 4)) : 0;
  const nextThreshold = total && stage < 4 ? Math.ceil(total * ((stage + 1) / 4)) : null;
  return {
    total,
    stage,
    nextThreshold,
    remaining: nextThreshold === null ? null : nextThreshold - checked,
    percent: total ? Math.min(100, (checked / total) * 100) : 0,
  };
}

export function hasMissedDay(arc: Arc, today: string): boolean {
  if (!arc.dailyRules.length) return false;
  const pastDays = Math.min(arcDuration(arc.startDate, arc.endDate), Math.max(0, daysBetween(arc.startDate, today)));
  return Array.from({ length: pastDays }, (_, index) => addDays(arc.startDate, index)).some(
    (date) => arc.dailyRules.some((rule) => !arc.dailyChecks[date]?.includes(rule.id)),
  );
}

export function restartArc(arc: Arc, today: string, newId: string): { previous: Arc; next: Arc } {
  const duration = arcDuration(arc.startDate, arc.endDate);
  return {
    previous: { ...arc, status: "archived", closedOn: today },
    next: {
      ...arc,
      id: newId,
      startDate: today,
      endDate: addDays(today, duration - 1),
      dailyChecks: {},
      weeklyChecks: {},
      weeklyCounts: {},
      weeklyDailyChecks: {},
      objectives: arc.objectives.map((objective) => objective.type === "boolean"
        ? { ...objective, completed: false }
        : { ...objective, current: 0 }),
      status: "active",
      closedOn: undefined,
    },
  };
}

export function replaceArcRules(arc: Arc, dailyRules: ArcRule[], weeklyRules: ArcWeeklyRule[]): Arc {
  const dailyIds = new Set(dailyRules.map((rule) => rule.id));
  const weeklyIds = new Set(weeklyRules.map((rule) => rule.id));
  return {
    ...arc,
    dailyRules,
    weeklyRules,
    dailyChecks: Object.fromEntries(
      Object.entries(arc.dailyChecks).map(([date, ids]) => [date, ids.filter((id) => dailyIds.has(id))]),
    ),
    weeklyChecks: Object.fromEntries(
      Object.entries(arc.weeklyChecks).map(([week, ids]) => [week, ids.filter((id) => weeklyIds.has(id))]),
    ),
    weeklyCounts: arc.weeklyCounts && Object.fromEntries(
      Object.entries(arc.weeklyCounts).map(([week, counts]) => [
        week,
        Object.fromEntries(Object.entries(counts).filter(([id]) => weeklyIds.has(id))),
      ]),
    ),
    weeklyDailyChecks: arc.weeklyDailyChecks && Object.fromEntries(
      Object.entries(arc.weeklyDailyChecks).map(([date, ids]) => [date, ids.filter((id) => weeklyIds.has(id))]),
    ),
  };
}

export function setDashboardWeeklyRule(arc: Arc, date: string, rule: ArcWeeklyRule, checked: boolean): Arc {
  const existing = arc.weeklyDailyChecks?.[date] ?? [];
  const wasChecked = existing.includes(rule.id);
  if (checked === wasChecked) return arc;
  const week = weekKey(date);
  const count = getWeeklyCount(arc, week, rule);
  if (checked && count >= (rule.frequency ?? 1)) return arc;
  return {
    ...arc,
    weeklyDailyChecks: {
      ...arc.weeklyDailyChecks,
      [date]: checked ? [...existing, rule.id] : existing.filter((id) => id !== rule.id),
    },
    weeklyCounts: {
      ...arc.weeklyCounts,
      [week]: {
        ...arc.weeklyCounts?.[week],
        [rule.id]: Math.max(0, count + (checked ? 1 : -1)),
      },
    },
  };
}

export function setArcWeeklyCount(arc: Arc, week: string, rule: ArcWeeklyRule, count: number): Arc {
  const markedDates = Object.keys(arc.weeklyDailyChecks ?? {})
    .filter((date) => weekKey(date) === week && arc.weeklyDailyChecks?.[date].includes(rule.id))
    .sort();
  const removed = new Set(markedDates.slice(Math.max(0, count)));
  return {
    ...arc,
    weeklyCounts: { ...arc.weeklyCounts, [week]: { ...arc.weeklyCounts?.[week], [rule.id]: count } },
    weeklyDailyChecks: arc.weeklyDailyChecks && Object.fromEntries(
      Object.entries(arc.weeklyDailyChecks).map(([date, ids]) => [date, removed.has(date) ? ids.filter((id) => id !== rule.id) : ids]),
    ),
  };
}

export function getArcStats(arc: Arc, today: string) {
  const asOf = arc.status !== "active" && arc.closedOn && arc.closedOn < today
    ? arc.closedOn
    : today;
  const duration = arcDuration(arc.startDate, arc.endDate);
  const elapsed = asOf < arc.startDate
    ? 0
    : Math.min(duration, arcDuration(arc.startDate, asOf));
  const dates = Array.from({ length: elapsed }, (_, index) =>
    addDays(arc.startDate, index),
  );
  const isPerfect = (date: string) =>
    arc.dailyRules.length > 0 &&
    arc.dailyRules.every((rule) => arc.dailyChecks[date]?.includes(rule.id));
  const perfectDays = dates.filter(isPerfect).length;
  const weeks = [...new Set(dates.map(weekKey))];
  const successfulWeeks = weeks.filter(
    (week) =>
      arc.weeklyRules.length > 0 &&
      arc.weeklyRules.every((rule) => getWeeklyCount(arc, week, rule) >= (rule.frequency ?? 1)),
  ).length;
  const checkedDaily = dates.reduce(
    (total, date) =>
      total +
      arc.dailyRules.filter((rule) => arc.dailyChecks[date]?.includes(rule.id))
        .length,
    0,
  );
  const checkedWeekly = weeks.reduce(
    (total, week) =>
      total +
      arc.weeklyRules.reduce(
        (sum, rule) => sum + Math.min(getWeeklyCount(arc, week, rule), rule.frequency ?? 1),
        0,
      ),
    0,
  );
  const possible =
    dates.length * arc.dailyRules.length +
    weeks.length * arc.weeklyRules.reduce((sum, rule) => sum + (rule.frequency ?? 1), 0);
  let streak = 0;
  for (let index = dates.length - 1; index >= 0; index -= 1) {
    if (index === dates.length - 1 && dates[index] === asOf && !isPerfect(asOf)) {
      continue;
    }
    if (!isPerfect(dates[index])) break;
    streak += 1;
  }
  if (arc.mode === "soft") streak = perfectDays;
  return {
    duration,
    elapsed,
    perfectDays,
    streak,
    successfulWeeks,
    weeks: weeks.length,
    checked: checkedDaily + checkedWeekly,
    possible,
    successRate: possible ? Math.round(((checkedDaily + checkedWeekly) / possible) * 100) : 0,
  };
}
