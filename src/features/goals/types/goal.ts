export const BOARD_YEAR = 2027;

export const goalCategories = [
  "Voyage",
  "Bien-être",
  "Apprentissage",
  "Sport",
  "Personnel",
  "Carrière",
] as const;

export type GoalCategory = (typeof goalCategories)[number];

export interface GoalStep {
  id: string;
  title: string;
  completed: boolean;
}

export interface Goal {
  id: string;
  title: string;
  description: string;
  imageUrl: string;
  category: GoalCategory;
  steps: GoalStep[];
  createdAt: string;
  completedAt?: string;
  isOnBoard?: boolean;
  deadline?: string;
}

export interface CreateGoalInput {
  title: string;
  description: string;
  imageUrl: string;
  category: GoalCategory;
  steps: string[];
  deadline: string;
}
