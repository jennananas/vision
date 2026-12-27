export const BOARD_YEAR = 2027;

export const goalCategories = [
  "Voyage",
  "Bien-être",
  "Apprentissage",
  "Sport",
  "Personnel",
  "Carrière",
] as const;

export type GoalCategory = string;

export interface GoalStep {
  id: string;
  title: string;
  completed: boolean;
}

export interface GoalImageCrop {
  zoom: number;
  horizontal: number;
  vertical: number;
}

export interface Goal {
  id: string;
  title: string;
  description: string;
  imageUrl: string;
  imageCrop?: GoalImageCrop;
  category: GoalCategory;
  steps: GoalStep[];
  createdAt: string;
  completedAt?: string;
  isOnBoard?: boolean;
  deadline?: string;
  generatedStepsCount?: number;
}

export interface CreateGoalInput {
  title: string;
  description: string;
  imageUrl: string;
  imageCrop?: GoalImageCrop;
  category: GoalCategory;
  steps: string[];
  deadline: string;
  generatedStepsCount?: number;
}
