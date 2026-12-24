import { BOARD_YEAR, type Goal } from "../types/goal";
import { OverviewTimeline } from "./OverviewTimeline";

interface OverviewPanelProps {
  goals: Goal[];
  stats: { totalGoals: number; totalSteps: number; completedSteps: number; percentage: number };
  deadline: { month: string; goals: Goal[] } | null;
  className?: string;
}

export function OverviewPanel({ goals, stats, deadline, className }: OverviewPanelProps) {
  return (
    <section className={`overview-panel${className ? ` ${className}` : ""}`} aria-label="Progression annuelle">
      <div className="overview-main">
        <div className="overview-progress-summary">
          <div className="overall-number">{stats.percentage}<span>%</span></div>
          <div className="overview-progress-copy">
            <strong>Progression de l’année</strong>
            <span>{stats.completedSteps} étapes cochées sur {stats.totalSteps}</span>
          </div>
        </div>
        <OverviewTimeline goals={goals} />
      </div>
      <div className="overview-stat overview-stat--rose">
        <span className="overview-stat-label font-bold">Objectifs</span>
        <strong>{stats.totalGoals}</strong>
        <span>à accomplir en {BOARD_YEAR}</span>
      </div>
      <div className="overview-stat overview-stat--blue">
        <span className="overview-stat-label font-bold">Prochaine échéance</span>
        <strong>{deadline?.month ?? "—"}</strong>
        <span title={deadline?.goals.map((goal) => goal.title).join(", ")}>
          {deadline?.goals.map((goal) => goal.title).join(", ") ?? "Aucune échéance"}
        </span>
      </div>
    </section>
  );
}
