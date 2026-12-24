import { Check } from 'lucide-react';
import { ScrollArea } from '../../../components/ui/scroll-area';
import type { GoalStep } from '../types/goal';

interface StepListProps {
  steps: GoalStep[];
  onToggle: (stepId: string) => void;
  compact?: boolean;
}

export function StepList({ steps, onToggle, compact = false }: StepListProps) {
  if (steps.length === 0) {
    return <p className="empty-steps">Ajoute quelques petites étapes pour commencer.</p>;
  }

  const list = (
    <ul className={`step-list${compact ? ' step-list--compact' : ''}`}>
      {steps.map((step) => (
        <li key={step.id}>
          <button
            className={`step-check ${step.completed ? 'is-checked' : ''}`}
            onClick={() => onToggle(step.id)}
            aria-label={`${step.completed ? 'Décocher' : 'Cocher'} : ${step.title}`}
            aria-pressed={step.completed}
          >
            {step.completed && <Check size={12} strokeWidth={3} />}
          </button>
          <span className={step.completed ? 'step-title is-complete' : 'step-title'}>{step.title}</span>
        </li>
      ))}
    </ul>
  );

  return steps.length > 5
    ? <ScrollArea className="step-scroll-area" type="auto">{list}</ScrollArea>
    : list;
}
