import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { useRef, useState, type MouseEvent } from "react";
import { ProgressBar } from "../../../components/ui/ProgressBar";
import { StepList } from "./StepList";
import type { Goal } from "../types/goal";

interface GoalCardProps {
  goal: Goal;
  onToggleStep: (goalId: string, stepId: string) => void;
  onDelete: (goalId: string) => void;
  onEdit: (goal: Goal, cropAspectRatio: number) => void;
}

const categoryClass: Record<Goal["category"], string> = {
  Voyage: "tag--blue",
  "Bien-être": "tag--sage",
  Apprentissage: "tag--rose",
  Personnel: "tag--cream",
  Carrière: "tag--dark",
  Sport: "tag--green",
};

export function GoalCard({
  goal,
  onToggleStep,
  onDelete,
  onEdit,
}: GoalCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const cardRef = useRef<HTMLElement>(null);
  const completed = goal.steps.filter((step) => step.completed).length;
  const progress = goal.steps.length
    ? Math.round((completed / goal.steps.length) * 100)
    : 0;

  function handleDoubleClick(event: MouseEvent<HTMLElement>) {
    if (
      event.target instanceof Element &&
      event.target.closest("button")
    ) {
      return;
    }
    handleEdit();
  }

  function handleEdit() {
    const imageBounds = cardRef.current
      ?.querySelector(".goal-image-wrap")
      ?.getBoundingClientRect();
    const cropAspectRatio =
      imageBounds && imageBounds.height > 0
        ? imageBounds.width / imageBounds.height
        : 0.72;
    onEdit(goal, cropAspectRatio);
  }

  return (
    <article
      ref={cardRef}
      className="goal-card"
      onDoubleClick={handleDoubleClick}
      title="Double-clique sur un champ pour modifier cet objectif"
    >
      <div className="goal-image-wrap">
        {goal.imageUrl ? (
          <img
            className="goal-image"
            src={goal.imageUrl}
            alt=""
            loading="lazy"
          />
        ) : (
          <div className="goal-image-placeholder">✿</div>
        )}
        <span className="image-sparkle">✧</span>
      </div>
      <div className="goal-content">
        <div className="goal-topline">
          <span className={`category-tag ${categoryClass[goal.category]}`}>
            {goal.category}
          </span>
          <div className="goal-menu-wrap">
            <button
              className="icon-button goal-menu-button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-label="Options de l'objectif"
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
        <h3>{goal.title}</h3>
        <p className="goal-description">{goal.description}</p>
        <div className="goal-progress-line">
          <ProgressBar
            value={progress}
            tone={
              goal.category === "Bien-être"
                ? "sage"
                : goal.category === "Voyage"
                  ? "blue"
                  : "rose"
            }
          />
          <span>{progress}%</span>
        </div>
        <div className="goal-steps-heading">
          <span>Petites étapes</span>
          <span>
            {completed}/{goal.steps.length}
          </span>
        </div>
        <StepList
          steps={goal.steps}
          onToggle={(stepId) => onToggleStep(goal.id, stepId)}
          compact
        />
      </div>
    </article>
  );
}
