import { CalendarDays } from "lucide-react";
import { useState } from "react";
import type { Goal } from "../types/goal";
import { GoalCard } from "./GoalCard";
import { GoalDoneStamp } from "./GoalDoneStamp";
import { goalImageStyle } from "./goalImageStyle";

interface GoalWallCardProps {
  goal: Goal;
  wallIndex: number;
  expanded: boolean;
  onToggleExpand: () => void;
  onToggleBoard: (goalId: string, isOnBoard: boolean) => void;
  onToggleStep: (goalId: string, stepId: string) => void;
  onDelete: (goalId: string) => void;
  onEdit: (goal: Goal, cropAspectRatio: number) => void;
}

const categoryClass: Record<string, string> = {
  Voyage: "tag--blue",
  "Bien-être": "tag--sage",
  Apprentissage: "tag--rose",
  Personnel: "tag--cream",
  Carrière: "tag--dark",
  Sport: "tag--green",
};

const monthNames = [
  "janv.",
  "févr.",
  "mars",
  "avr.",
  "mai",
  "juin",
  "juil.",
  "août",
  "sept.",
  "oct.",
  "nov.",
  "déc.",
];

function getDeadlineMonth(deadline?: string) {
  const month = Number(deadline?.slice(5, 7));
  return Number.isInteger(month) && month >= 1 && month <= 12
    ? monthNames[month - 1]
    : monthNames[11];
}

export function GoalWallCard({
  goal,
  wallIndex,
  expanded,
  onToggleExpand,
  onToggleBoard,
  onToggleStep,
  onDelete,
  onEdit,
}: GoalWallCardProps) {
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);
  const completedSteps = goal.steps.filter((step) => step.completed).length;
  const isComplete =
    goal.steps.length > 0 && completedSteps === goal.steps.length;
  const hasImage = Boolean(goal.imageUrl) && failedImageUrl !== goal.imageUrl;
  const tilt = ["tilt-left", "tilt-right", "tilt-soft", "tilt-alt"][
    wallIndex % 4
  ];

  return (
    <div
      className={`goal-wall-item goal-wall-item--${tilt}${expanded ? " is-expanded" : ""}${isComplete ? " is-done" : ""}`}
    >
      {expanded ? (
        <GoalCard
          goal={goal}
          onToggleStep={onToggleStep}
          onDelete={onDelete}
          isOnBoard={goal.isOnBoard !== false}
          onToggleBoard={onToggleBoard}
          onEdit={onEdit}
          onCollapse={onToggleExpand}
        />
      ) : (
        <button
          className="goal-wall-card"
          type="button"
          aria-label={`Déplier l'objectif ${goal.title}`}
          aria-expanded={false}
          onClick={onToggleExpand}
        >
          <span className="goal-wall-image">
            <span className="goal-wall-photo">
              {hasImage ? (
                <img
                  src={goal.imageUrl}
                  alt=""
                  loading="lazy"
                  style={goalImageStyle(goal.imageCrop)}
                  onError={() => setFailedImageUrl(goal.imageUrl)}
                />
              ) : (
                <span className="goal-image-placeholder" aria-hidden="true">
                  <span className="goal-placeholder-sun" />
                  <span className="goal-placeholder-hill goal-placeholder-hill--back" />
                  <span className="goal-placeholder-hill goal-placeholder-hill--front" />
                  <span className="goal-placeholder-flag">
                    <span />
                  </span>
                </span>
              )}
              <span
                className={`category-tag ${categoryClass[goal.category] ?? "tag--rose"}`}
              >
                {goal.category}
              </span>
            </span>
          </span>
          <span className="goal-wall-content">
            <strong className="goal-wall-title">{goal.title}</strong>
            <span className="goal-wall-meta">
              <span
                className="goal-wall-dots"
                role="img"
                aria-label={`${completedSteps} étape${completedSteps === 1 ? "" : "s"} terminée${completedSteps === 1 ? "" : "s"} sur ${goal.steps.length}`}
              >
                {goal.steps.map((step) => (
                  <span
                    key={step.id}
                    className={
                      step.completed
                        ? "goal-wall-dot is-complete"
                        : "goal-wall-dot"
                    }
                    aria-hidden="true"
                  />
                ))}
              </span>
              <span className="goal-wall-deadline">
                {completedSteps}/{goal.steps.length} · {getDeadlineMonth(goal.deadline)}
                <CalendarDays size={12} aria-hidden="true" />
              </span>
            </span>
          </span>
          {isComplete && <GoalDoneStamp completedAt={goal.completedAt} />}
        </button>
      )}
    </div>
  );
}
