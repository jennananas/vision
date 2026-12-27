export type GoalKind = "lose" | "maintain" | "gain";
export type Activity = "sedentary" | "active" | "very-active";
export type Sex = "female" | "male" | "unspecified";

export interface DietGoal {
  kind: GoalKind;
  weight: number;
  targetWeight: number;
  pace: number;
  age: number;
  height: number;
  sex: Sex;
  activity: Activity;
  workouts: number;
  context: string;
  eligible: boolean;
  customCalories?: number | null;
  customProtein?: number | null;
}

export interface DietEntry {
  date: string;
  meals: string;
  calories: number | null;
  protein: number | null;
  proteinExact: boolean;
  weight: number | null;
  sport: string;
  sportDetails: string;
  debrief?: string;
}

export interface DietData {
  goal: DietGoal | null;
  startingWeight: number | null;
  entries: Record<string, DietEntry>;
}

export const EMPTY_DIET: DietData = { goal: null, startingWeight: null, entries: {} };

function metabolism(goal: DietGoal) {
  const basal = 10 * goal.weight + 6.25 * goal.height - 5 * goal.age + (goal.sex === "male" ? 5 : -161);
  const activityFactor = { sedentary: 1.2, active: 1.4, "very-active": 1.6 }[goal.activity] + goal.workouts * 0.025;
  return { basal, activityFactor, expenditure: basal * activityFactor };
}

export function planCalculation(goal: DietGoal) {
  const { basal, activityFactor, expenditure } = metabolism(goal);
  const adjustment = goal.kind === "maintain" ? 0 : (goal.kind === "lose" ? -1 : 1) * goal.pace * 7700 / 7;
  const proteinFactor = goal.workouts >= 3 ? 1.4 : goal.workouts > 0 || goal.activity !== "sedentary" ? 1.2 : 0.8;
  return { basal, activityFactor, expenditure, adjustment, proteinFactor };
}

export function estimatePlan(goal: DietGoal): { basal: number; expenditure: number; calories: number; protein: number; adjustment: number } | null {
  const { age, height, weight, sex, eligible, activity, workouts, kind, pace } = goal;
  const targetWeight = kind === "maintain" ? weight : goal.targetWeight;
  if (![age, height, weight, targetWeight, workouts, pace].every(Number.isFinite) || !Number.isInteger(workouts) || workouts < 0 || workouts > 6 || ![0.25, 0.5, 0.75].includes(pace) || !["lose", "maintain", "gain"].includes(kind) || !["sedentary", "active", "very-active"].includes(activity) || !["female", "male", "unspecified"].includes(sex)) return null;
  if (!eligible || age < 18 || age > 65 || sex === "unspecified" || height < 120 || height > 230 || weight < 30 || weight > 300 || targetWeight < 30 || targetWeight > 300) return null;
  const bmi = weight / ((height / 100) ** 2);
  const targetBmi = targetWeight / ((height / 100) ** 2);
  if (bmi < 18.5 || (kind === "lose" && (targetBmi < 18.5 || targetWeight >= weight)) || (kind === "gain" && targetWeight <= weight)) return null;
  const { basal, expenditure, adjustment, proteinFactor } = planCalculation(goal);
  const calories = expenditure + adjustment;
  if (calories < (sex === "male" ? 1500 : 1200)) return null;
  return { basal: Math.round(basal), expenditure: Math.round(expenditure), calories: Math.round(calories), protein: Math.round(weight * proteinFactor), adjustment: Math.round(adjustment) };
}

export function effectiveNutritionTargets(goal: DietGoal): { calories: number | null; protein: number | null } {
  const plan = estimatePlan(goal);
  const calories = Number.isFinite(goal.customCalories) && Number(goal.customCalories) > 0
    ? Number(goal.customCalories)
    : plan?.calories ?? null;
  const protein = Number.isFinite(goal.customProtein) && Number(goal.customProtein) > 0
    ? Number(goal.customProtein)
    : plan?.protein ?? null;
  return { calories, protein };
}

export function planWarning(goal: DietGoal, plan: ReturnType<typeof estimatePlan>): string | null {
  if (plan && goal.kind === "lose" && plan.calories < plan.basal) {
    return "Attention : cette estimation est inférieure au métabolisme de base et peut ne pas couvrir tes besoins. Ne la suis pas sans validation par un professionnel de santé.";
  }
  if ((goal.kind !== "maintain" && goal.pace >= 0.5) || (plan && Math.abs(plan.adjustment) > plan.expenditure * 0.2)) {
    return "Attention : ce rythme ou cet ajustement peut ne pas convenir à tes besoins. Fais valider ce plan par un professionnel de santé avant de le suivre.";
  }
  return null;
}

export function estimatePlanPreview(goal: DietGoal) {
  const { kind, weight, targetWeight, pace, age, height, sex, activity, workouts } = goal;
  const validWeight = Number.isFinite(weight) && weight >= 30 && weight <= 300;
  const validTarget = Number.isFinite(targetWeight) && targetWeight >= 30 && targetWeight <= 300;
  const validPace = [0.25, 0.5, 0.75].includes(pace);
  const validActivity = ["sedentary", "active", "very-active"].includes(activity) && Number.isInteger(workouts) && workouts >= 0 && workouts <= 6;
  const validAge = Number.isInteger(age) && age >= 18 && age <= 65;
  const validHeight = Number.isFinite(height) && height >= 120 && height <= 230;
  const validSex = sex === "female" || sex === "male";
  const validDirection = kind === "maintain" || (kind === "lose" && targetWeight < weight) || (kind === "gain" && targetWeight > weight);
  const validGoal = validWeight && (kind === "maintain" || (validTarget && validPace && validDirection));
  const lowWeight = validWeight && validHeight && (weight / (height / 100) ** 2 < 18.5 || (kind === "lose" && validTarget && targetWeight / (height / 100) ** 2 < 18.5));
  const restricted = (age !== 0 && !validAge) || lowWeight;
  const weeks = validGoal && kind !== "maintain" && !restricted ? Math.abs(targetWeight - weight) / pace : null;
  const adjustment = validGoal && !restricted ? Math.round(kind === "maintain" ? 0 : (kind === "lose" ? -1 : 1) * pace * 7700 / 7) : null;
  const metrics = validWeight && validAge && validHeight && validSex && validActivity && !lowWeight ? metabolism(goal) : null;
  const plan = estimatePlan(goal);

  let message: string | null = null;
  if (!validWeight || (kind !== "maintain" && !validTarget)) message = "Indique ton poids actuel et, si nécessaire, ton poids visé pour estimer la durée.";
  else if (!validDirection) message = "Le poids visé doit correspondre au sens de ton objectif.";
  else if (age !== 0 && !validAge) message = "Le calcul nutritionnel est réservé aux adultes de 18 à 65 ans. Un professionnel peut t’aider.";
  else if (lowWeight) message = "Ce poids ou ce poids visé nécessite un accompagnement professionnel ; aucune cible automatique n’est proposée.";
  else if (!validAge || !validHeight || !validSex) message = "Renseigne ton âge, ta taille et le sexe utilisé par la formule pour estimer tes besoins.";
  else if (!goal.eligible) message = "Confirme les conditions de santé ci-dessous pour afficher les cibles de calories et de protéines.";
  else if (!plan) message = "La cible calculée est inférieure au minimum de sécurité. Essaie un rythme plus doux ou demande conseil à un professionnel.";

  return { plan, weeks, adjustment, basal: metrics ? Math.round(metrics.basal) : null, expenditure: metrics ? Math.round(metrics.expenditure) : null, message };
}

export function emptyEntry(date: string): DietEntry {
  return { date, meals: "", calories: null, protein: null, proteinExact: false, weight: null, sport: "", sportDetails: "" };
}

export function debriefInput(entry: DietEntry, data: DietData) {
  const previousDays = Array.from({ length: 6 }, (_, index) => data.entries[dateOffset(entry.date, index - 6)]).filter((day): day is DietEntry => Boolean(day));
  const days = [...previousDays, entry];
  return {
    date: entry.date,
    meals: entry.meals,
    calories: entry.calories,
    protein: entry.protein,
    proteinExact: entry.proteinExact,
    weight: entry.weight,
    sport: entry.sport,
    sportDetails: entry.sportDetails,
    targets: data.goal ? effectiveNutritionTargets(data.goal) : { calories: null, protein: null },
    context: data.goal?.context ?? "",
    weightHistory: days.flatMap((day) => day.weight !== null ? [{ date: day.date, weight: day.weight }] : []),
    sportHistory: previousDays.flatMap((day) => day.sport || day.sportDetails ? [{ date: day.date, sport: day.sport, sportDetails: day.sportDetails }] : []),
  };
}

export function sameDebriefInput(left: DietEntry, right: DietEntry): boolean {
  return left.meals === right.meals && left.calories === right.calories && left.protein === right.protein &&
    left.proteinExact === right.proteinExact && left.weight === right.weight &&
    left.sport === right.sport && left.sportDetails === right.sportDetails;
}

export function invalidateChangedDebriefs(previous: DietData, next: DietData): DietData {
  const entries = { ...next.entries };
  let changed = false;
  for (const [date, entry] of Object.entries(entries)) {
    const old = previous.entries[date];
    if (!old?.debrief || entry.debrief !== old.debrief) continue;
    if (JSON.stringify(debriefInput(old, previous)) !== JSON.stringify(debriefInput(entry, next))) {
      entries[date] = { ...entry, debrief: undefined };
      changed = true;
    }
  }
  return changed ? { ...next, entries } : next;
}

export function dateOffset(date: string, days: number): string {
  const value = new Date(`${date}T12:00:00`);
  value.setDate(value.getDate() + days);
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
}

export function weightAverage(entries: DietEntry[], end: string, days = 7): number | null {
  const start = dateOffset(end, -(days - 1));
  const weights = entries.flatMap((entry) => entry.date >= start && entry.date <= end && entry.weight !== null ? [entry.weight] : []);
  return weights.length ? weights.reduce((sum, weight) => sum + weight, 0) / weights.length : null;
}
