import { Check } from "lucide-react";

interface GoalDoneStampProps {
  completedAt?: string;
}

export function GoalDoneStamp({ completedAt }: GoalDoneStampProps) {
  const date = completedAt ? new Date(completedAt) : null;
  const dateLabel =
    date && !Number.isNaN(date.getTime())
      ? date.toLocaleDateString("fr-FR", {
          day: "numeric",
          month: "short",
          year: "numeric",
        })
      : null;

  return (
    <span
      className="goal-done-stamp"
      role="img"
      aria-label={dateLabel ? `Réalisé le ${dateLabel}` : "Objectif réalisé"}
    >
      <span className="goal-done-stamp-title">
        <span className="goal-done-check" aria-hidden="true">
          <Check size={15} strokeWidth={3} />
        </span>
        <strong>CHECK</strong>
      </span>
      {dateLabel && completedAt && (
        <time className="goal-done-date" dateTime={completedAt}>
          Réalisé le {dateLabel}
        </time>
      )}
    </span>
  );
}
