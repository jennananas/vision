import { Check } from "lucide-react";
import type { CSSProperties } from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { BOARD_YEAR, type Goal } from "../types/goal";

const months = [
  { name: "Janvier", shortName: "Janv." },
  { name: "Février", shortName: "Févr." },
  { name: "Mars", shortName: "Mars" },
  { name: "Avril", shortName: "Avr." },
  { name: "Mai", shortName: "Mai" },
  { name: "Juin", shortName: "Juin" },
  { name: "Juillet", shortName: "Juil." },
  { name: "Août", shortName: "Août" },
  { name: "Septembre", shortName: "Sept." },
  { name: "Octobre", shortName: "Oct." },
  { name: "Novembre", shortName: "Nov." },
  { name: "Décembre", shortName: "Déc." },
];

interface OverviewTimelineProps {
  goals: Goal[];
}

function getDeadlineMonth(deadline?: string) {
  const month = Number(deadline?.slice(5, 7));
  return Number.isInteger(month) && month >= 1 && month <= 12
    ? month - 1
    : 11;
}

function isGoalComplete(goal: Goal) {
  return goal.steps.length > 0 && goal.steps.every((step) => step.completed);
}

export function OverviewTimeline({ goals }: OverviewTimelineProps) {
  const today = new Date();
  const currentYear = today.getFullYear();
  const currentMonth =
    currentYear < BOARD_YEAR
      ? 0
      : currentYear > BOARD_YEAR
        ? 11
        : today.getMonth();
        const compactMonthCount = 5;
  const firstVisibleMonth = Math.min(
  Math.max(0, currentMonth - 2),
  months.length - compactMonthCount
);
 const lastVisibleMonth = firstVisibleMonth + compactMonthCount - 1;
 
  const compactProgress =
    compactMonthCount <= 1
      ? 0
      : ((currentMonth - firstVisibleMonth) / (compactMonthCount - 1)) * 100;
  const timelineStyle = {
    "--timeline-progress": `${(currentMonth / (months.length - 1)) * 100}%`,
    "--compact-timeline-progress": `${compactProgress}%`,
    "--timeline-inset": `${50 / months.length}%`,
    "--compact-timeline-inset": `${50 / compactMonthCount}%`,
  } as CSSProperties;

  const goalsByMonth = months.map(() => [] as Goal[]);
  goals.forEach((goal) => {
    goalsByMonth[getDeadlineMonth(goal.deadline)].push(goal);
  });

  return (
    <ol
      className="overview-timeline"
      style={timelineStyle}
      aria-label={`Frise des objectifs de ${BOARD_YEAR}`}
    >
      {months.map((month, index) => {
        const monthGoals = goalsByMonth[index];
        const totalSteps = monthGoals.reduce(
          (total, goal) => total + goal.steps.length,
          0,
        );
        const completedSteps = monthGoals.reduce(
          (total, goal) =>
            total + goal.steps.filter((step) => step.completed).length,
          0,
        );
        const monthStyle = {
          "--month-progress":
            totalSteps === 0
              ? "0%"
              : `${(completedSteps / totalSteps) * 100}%`,
        } as CSSProperties;
        const isComplete =
          monthGoals.length > 0 && monthGoals.every(isGoalComplete);
        const goalNames = monthGoals.map((goal) => goal.title).join(", ");
        const classes = [
          "overview-timeline-month",
          index >= firstVisibleMonth && index <= lastVisibleMonth
            ? "is-window"
            : "",
          index === currentMonth ? "is-current" : "",
          monthGoals.length > 0 ? "has-goals" : "",
          isComplete ? "is-complete" : "",
        ]
          .filter(Boolean)
          .join(" ");

        return (
          <li
            className={classes}
            key={month.name}
            style={monthStyle}
            aria-current={index === currentMonth ? "date" : undefined}
            aria-label={`${month.name}${goalNames ? ` : ${goalNames}` : ""}${isComplete ? ", réalisé" : ""}`}
          >
            <span className="overview-timeline-label">{month.shortName}</span>
            {monthGoals.length > 0 ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    className="overview-timeline-marker overview-timeline-marker--trigger"
                    type="button"
                    aria-label={`Afficher les objectifs de ${month.name}`}
                  >
                    {isComplete ? <Check size={12} strokeWidth={3} /> : null}
                  </button>
                </TooltipTrigger>
                <TooltipContent
                  className="overview-timeline-tooltip"
                  side="top"
                  align="center"
                  sideOffset={8}
                  showArrow={false}
                >
                  <strong className="overview-timeline-tooltip-title">
                    {month.name}
                  </strong>
                  <ul className="overview-timeline-tooltip-list">
                    {monthGoals.map((goal) => (
                      <li key={goal.id}>{goal.title}</li>
                    ))}
                  </ul>
                </TooltipContent>
              </Tooltip>
            ) : (
              <span
                className="overview-timeline-marker"
                aria-hidden="true"
              />
            )}
            <span className="overview-timeline-milestone" aria-hidden="true">
              {monthGoals[0]?.title}
              {monthGoals.length > 1 ? ` +${monthGoals.length - 1}` : ""}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
