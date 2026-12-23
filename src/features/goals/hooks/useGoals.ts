import { useMemo } from 'react';
import { initialGoals } from '../data/initialGoals';
import type { CreateGoalInput, Goal } from '../types/goal';
import { useUserDocument } from '../../../hooks/useUserDocument';

const createId = () => globalThis.crypto?.randomUUID?.() ?? `goal-${Date.now()}-${Math.random()}`;

function getCompletedAt(
  steps: Goal["steps"],
  previousSteps: Goal["steps"],
  previousCompletedAt?: string,
) {
  const isComplete = steps.length > 0 && steps.every((step) => step.completed);
  if (!isComplete) return undefined;
  if (previousCompletedAt) return previousCompletedAt;

  const wasComplete =
    previousSteps.length > 0 && previousSteps.every((step) => step.completed);
  return wasComplete ? undefined : new Date().toISOString();
}

export function useGoals(userId: string) {
  const defaultGoals = useMemo(() => {
    const migrationDate = new Date().toISOString();
    return initialGoals.map((goal) =>
      !goal.completedAt &&
      goal.steps.length > 0 &&
      goal.steps.every((step) => step.completed)
        ? { ...goal, completedAt: migrationDate }
        : goal,
    );
  }, []);
  const {
    data: goals,
    setData: setGoals,
    error: storageError,
    isLoading,
  } = useUserDocument<Goal[]>(userId, "goals", defaultGoals);

  const stats = useMemo(() => {
    const totalSteps = goals.reduce((sum, goal) => sum + goal.steps.length, 0);
    const completedSteps = goals.reduce(
      (sum, goal) => sum + goal.steps.filter((step) => step.completed).length,
      0,
    );
    return {
      totalGoals: goals.length,
      totalSteps,
      completedSteps,
      percentage: totalSteps === 0 ? 0 : Math.round((completedSteps / totalSteps) * 100),
    };
  }, [goals]);

  function addGoal(input: CreateGoalInput) {
    const goal: Goal = {
      id: createId(),
      title: input.title.trim(),
      description: input.description.trim(),
      imageUrl: input.imageUrl.trim(),
      imageCrop: input.imageCrop,
      category: input.category,
      deadline: input.deadline,
      createdAt: new Date().toISOString(),
      isOnBoard: true,
      steps: input.steps
        .map((title) => title.trim())
        .filter(Boolean)
        .map((title) => ({ id: createId(), title, completed: false })),
    };
    setGoals((current) => [goal, ...current]);
  }

  function updateGoal(goalId: string, input: CreateGoalInput) {
    setGoals((current) =>
      current.map((goal) => {
        if (goal.id !== goalId) return goal;

        const remainingSteps = [...goal.steps];
        const steps = input.steps.map((rawTitle) => {
          const title = rawTitle.trim();
          const existingIndex = remainingSteps.findIndex(
            (step) => step.title === title,
          );
          if (existingIndex === -1) {
            return { id: createId(), title, completed: false };
          }
          const [existing] = remainingSteps.splice(existingIndex, 1);
          return { ...existing, title };
        });

        return {
          ...goal,
          title: input.title.trim(),
          description: input.description.trim(),
          imageUrl: input.imageUrl.trim(),
          imageCrop: input.imageCrop,
          category: input.category,
          deadline: input.deadline,
          steps,
          completedAt: getCompletedAt(steps, goal.steps, goal.completedAt),
        };
      }),
    );
  }

  function toggleStep(goalId: string, stepId: string) {
    setGoals((current) =>
      current.map((goal) => {
        if (goal.id !== goalId) return goal;
        const steps = goal.steps.map((step) =>
          step.id === stepId ? { ...step, completed: !step.completed } : step,
        );
        return {
          ...goal,
          steps,
          completedAt: getCompletedAt(steps, goal.steps, goal.completedAt),
        };
      }),
    );
  }

  function deleteGoal(goalId: string) {
    setGoals((current) => current.filter((goal) => goal.id !== goalId));
  }

  function setGoalOnBoard(goalId: string, isOnBoard: boolean) {
    setGoals((current) =>
      current.map((goal) =>
        goal.id === goalId ? { ...goal, isOnBoard } : goal,
      ),
    );
  }

  function resetGoals() {
    setGoals([]);
  }

  return {
    goals,
    stats,
    storageError,
    isLoading,
    addGoal,
    updateGoal,
    toggleStep,
    deleteGoal,
    setGoalOnBoard,
    resetGoals,
  };
}
