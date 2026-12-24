import {
  CalendarDays,
  MoreHorizontal,
  Pencil,
  Pin,
  PinOff,
  Trash2,
} from "lucide-react";
import { useRef, useState, type MouseEvent } from "react";
import { ProgressBar } from "../../../components/ui/ProgressBar";
import { StepList } from "./StepList";
import type { Goal } from "../types/goal";
import { GoalDoneStamp } from "./GoalDoneStamp";
import { goalImageStyle } from "./goalImageStyle";

interface GoalCardProps {
  goal: Goal;
  onToggleStep: (goalId: string, stepId: string) => void;
  onDelete: (goalId: string) => void;
  isOnBoard: boolean;
  onToggleBoard: (goalId: string, isOnBoard: boolean) => void;
  onEdit: (goal: Goal, cropAspectRatio: number) => void;
  onCollapse?: () => void;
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
  "Janvier",
  "Février",
  "Mars",
  "Avril",
  "Mai",
  "Juin",
  "Juillet",
  "Août",
  "Septembre",
  "Octobre",
  "Novembre",
  "Décembre",
];

function getDeadlineMonth(deadline?: string) {
  const month = Number(deadline?.slice(5, 7));
  return Number.isInteger(month) && month >= 1 && month <= 12
    ? monthNames[month - 1]
    : monthNames[11];
}

export function GoalCard({
  goal,
  onToggleStep,
  onDelete,
  isOnBoard,
  onToggleBoard,
  onEdit,
  onCollapse,
}: GoalCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);
  const cardRef = useRef<HTMLElement>(null);
  const completed = goal.steps.filter((step) => step.completed).length;
  const isComplete = goal.steps.length > 0 && completed === goal.steps.length;
  const progress = goal.steps.length
    ? Math.round((completed / goal.steps.length) * 100)
    : 0;
  const progressStatus =
    goal.steps.length === 0 || completed === 0
      ? "À commencer"
      : completed === goal.steps.length
        ? "Accompli"
        : "En route";
  const deadlineMonth = getDeadlineMonth(goal.deadline);
  const hasImage = Boolean(goal.imageUrl) && failedImageUrl !== goal.imageUrl;

  function handleDoubleClick(event: MouseEvent<HTMLElement>) {
    if (onCollapse) return;
    if (
      event.target instanceof Element &&
      event.target.closest("button")
    ) {
      return;
    }
    handleEdit();
  }

  function handleClick(event: MouseEvent<HTMLElement>) {
    if (
      !onCollapse ||
      (event.target instanceof Element && event.target.closest("button, .goal-steps-wrap"))
    ) {
      return;
    }
    onCollapse();
  }

  function handleEdit() {
    const imageBounds = cardRef.current
      ?.querySelector(".goal-image-wrap")
      ?.getBoundingClientRect();
    const cropAspectRatio =
      imageBounds && imageBounds.height > 0
        ? imageBounds.width / imageBounds.height
        : 2.4;
    onEdit(goal, cropAspectRatio);
  }

  return (
    <article
      ref={cardRef}
      className={`goal-card${menuOpen ? " is-menu-open" : ""}${isComplete ? " is-done" : ""}`}
      onClick={onCollapse ? handleClick : undefined}
      onDoubleClick={handleDoubleClick}
      title={
        onCollapse
          ? "Clique sur la carte pour la replier"
          : "Double-clique sur un champ pour modifier cet objectif"
      }
    >
      <div className="goal-image-wrap">
        {hasImage ? (
          <div className="goal-image-clip">
            <img
              className="goal-image"
              src={goal.imageUrl}
              alt=""
              loading="lazy"
              style={goalImageStyle(goal.imageCrop)}
              onError={() => setFailedImageUrl(goal.imageUrl)}
            />
          </div>
        ) : (
          <div className="goal-image-placeholder" aria-hidden="true">
            <span className="goal-placeholder-sun" />
            <span className="goal-placeholder-hill goal-placeholder-hill--back" />
            <span className="goal-placeholder-hill goal-placeholder-hill--front" />
            <span className="goal-placeholder-flag">
              <span />
            </span>
          </div>
        )}
        <div className="goal-image-overlay">
          <span
            className={`category-tag ${categoryClass[goal.category] ?? "tag--rose"}`}
          >
            {goal.category}
          </span>
          <div className="goal-menu-wrap">
            <button
              className="icon-button goal-menu-button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-label="Options de l'objectif"
              aria-expanded={menuOpen}
            >
              <MoreHorizontal size={19} />
            </button>
            {menuOpen && (
              <div className="goal-menu">
                <button
                  onClick={() => {
                    handleEdit();
                    setMenuOpen(false);
                  }}
                >
                  <Pencil size={14} /> Modifier
                </button>
                <button
                  onClick={() => {
                    onToggleBoard(goal.id, !isOnBoard);
                    setMenuOpen(false);
                  }}
                >
                  {isOnBoard ? <PinOff size={14} /> : <Pin size={14} />}
                  {isOnBoard ? "Retirer du board" : "Ajouter au board"}
                </button>
                <button
                  onClick={() => {
                    onDelete(goal.id);
                    setMenuOpen(false);
                  }}
                >
                  <Trash2 size={14} /> Supprimer
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
      <div className="goal-content">
        <h3>{goal.title}</h3>
        <p className="goal-description">{goal.description}</p>
        <div className="goal-progress-line">
          <ProgressBar
            value={progress}
            label={`Progression de ${goal.title}`}
          />
          <span>
            {completed}/{goal.steps.length} · {progressStatus}
          </span>
        </div>
        <div className="goal-steps-wrap">
          <StepList
            steps={goal.steps}
            onToggle={(stepId) => onToggleStep(goal.id, stepId)}
            compact
          />
        </div>
        {!onCollapse && (
          <footer className="goal-card-footer">
            <CalendarDays size={19} aria-hidden="true" />
            <span>
              Échéance · <strong>{deadlineMonth}</strong>
            </span>
          </footer>
        )}
      </div>
      {isComplete && <GoalDoneStamp completedAt={goal.completedAt} />}
    </article>
  );
}
