import { useMemo, useState, type CSSProperties } from "react";
import {
  ArrowUpRight,
  ArrowUp,
  ArrowDown,
  LayoutGrid,
  Image,
  Plus,
  RotateCcw,
} from "lucide-react";
import { Sidebar } from "../components/layout/Sidebar";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Modal } from "../components/ui/Modal";
import { GoalCard } from "../features/goals/components/GoalCard";
import { GoalWallCard } from "../features/goals/components/GoalWallCard";
import { GoalForm } from "../features/goals/components/GoalForm";
import { OverviewTimeline } from "../features/goals/components/OverviewTimeline";
import { BilanPage } from "../features/bilan/components/BilanPage";
import { VictoriesPage } from "../features/victories/components/VictoriesPage";
import { YearInPixelsPage } from "../features/year-in-pixels/components/YearInPixelsPage";
import { useGoals } from "../features/goals/hooks/useGoals";
import { useVictories } from "../features/victories/hooks/useVictories";
import { useUserDocument } from "../hooks/useUserDocument";
import { useAuthSession } from "../features/auth/hooks/useAuthSession";
import { useProfile } from "../features/auth/hooks/useProfile";
import { SignInPage } from "../features/auth/components/SignInPage";
import { ProfileSettings } from "../features/auth/components/ProfileSettings";
import { isSupabaseConfigured } from "../lib/supabase";
import {
  goalCategories,
  BOARD_YEAR,
  type CreateGoalInput,
  type Goal,
  type GoalCategory,
} from "../features/goals/types/goal";

type Filter = "all" | "active" | "done";
type Page = "home" | "archive" | "victories" | "bilan" | "pixels";
const goalSortOptions = [
  { value: "deadline", label: "Date d’échéance" },
  { value: "status", label: "Statut" },
  { value: "category", label: "Catégorie" },
] as const;
type GoalSortBy = (typeof goalSortOptions)[number]["value"];
type SortDirection = "asc" | "desc";
const DEFAULT_CROP_ASPECT_RATIO = 2.4;
const DEFAULT_WALL_QUOTE = "Un petit pas chaque jour, et l'année est à moi.";
const MONTH_NAMES = [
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

function findUpcomingDeadline(goals: Goal[]) {
  const currentDate = new Date();
  const today = [
    currentDate.getFullYear(),
    String(currentDate.getMonth() + 1).padStart(2, "0"),
    String(currentDate.getDate()).padStart(2, "0"),
  ].join("-");

  const upcoming = goals
    .filter(
      (goal) =>
        !(
          goal.steps.length > 0 &&
          goal.steps.every((step) => step.completed)
        ),
    )
    .map((goal) => ({
      goal,
      deadline: goal.deadline || `${BOARD_YEAR}-12-31`,
    }))
    .filter(({ deadline }) => {
      const month = Number(deadline.slice(5, 7));
      return (
        /^\d{4}-\d{2}-\d{2}$/.test(deadline) &&
        month >= 1 &&
        month <= 12 &&
        deadline >= today
      );
    })
    .sort((left, right) => left.deadline.localeCompare(right.deadline));

  const nextDeadline = upcoming[0];
  if (!nextDeadline) return null;

  return {
    goals: upcoming
      .filter(
        ({ deadline }) => deadline.slice(0, 7) === nextDeadline.deadline.slice(0, 7),
      )
      .map(({ goal }) => goal),
    month: MONTH_NAMES[Number(nextDeadline.deadline.slice(5, 7)) - 1],
  };
}

export default function App() {
  const { session, isLoading, error, signOut } = useAuthSession();
  if (!isSupabaseConfigured) return <SignInPage />;
  if (isLoading) {
    return (
      <main className="auth-page">
        <p role="status">Chargement de ton espace…</p>
      </main>
    );
  }
  if (!session) return <SignInPage initialError={error} />;

  return (
    <AuthenticatedApp
      userId={session.user.id}
      email={session.user.email ?? ""}
      onSignOut={() => void signOut()}
    />
  );
}

interface AuthenticatedAppProps {
  userId: string;
  email: string;
  onSignOut: () => void;
}

function AuthenticatedApp({ userId, email, onSignOut }: AuthenticatedAppProps) {
  const {
    profile,
    isLoading: isProfileLoading,
    error: profileError,
    saveUsername,
    uploadAvatar,
  } = useProfile(userId, email);
  const {
    goals,
    stats,
    storageError,
    isLoading: areGoalsLoading,
    addGoal,
    updateGoal,
    toggleStep,
    deleteGoal,
    setGoalOnBoard,
    resetGoals,
  } = useGoals(userId);
  const today = new Date().toLocaleDateString("fr-FR", {
          weekday: "long",
          day: "numeric",
          month: "long",
          year: "numeric"});
  const upcomingDeadline = findUpcomingDeadline(goals);
  const {
    victories,
    addVictory,
    error: victoriesError,
    isLoading: areVictoriesLoading,
  } = useVictories(userId);
  const {
    data: wallQuote,
    setData: setWallQuote,
    error: wallQuoteError,
    isLoading: isWallQuoteLoading,
  } = useUserDocument(userId, "wall_quote", DEFAULT_WALL_QUOTE);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isPinGoalsOpen, setIsPinGoalsOpen] = useState(false);
  const [selectedGoalIds, setSelectedGoalIds] = useState<string[]>([]);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [cropAspectRatio, setCropAspectRatio] = useState(
    DEFAULT_CROP_ASPECT_RATIO,
  );
  const [isResetOpen, setIsResetOpen] = useState(false);
  const [page, setPage] = useState<Page>("home");
  const [filter, setFilter] = useState<Filter>("all");
  const [categoryFilter, setCategoryFilter] = useState<GoalCategory | null>(
    null,
  );
  const [goalSortBy, setGoalSortBy] = useState<GoalSortBy>("deadline");
  const [sortDirection, setSortDirection] = useState<SortDirection>("asc");
  const [goalView, setGoalView] = useState<"grid" | "wall">("grid");
  const [expandedWallGoalId, setExpandedWallGoalId] = useState<string | null>(
    null,
  );
  const [wallQuoteDraft, setWallQuoteDraft] = useState("");
  const [isEditingWallQuote, setIsEditingWallQuote] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const persistenceError = storageError ?? victoriesError ?? wallQuoteError;

  const availableCategories = useMemo(
    () => [...new Set([...goalCategories, ...goals.map((goal) => goal.category)])],
    [goals],
  );

  const filteredGoals = useMemo(() => {
    let visible =
      page === "archive"
        ? goals.filter(
            (goal) =>
              goal.steps.length > 0 &&
              goal.steps.every((step) => step.completed),
          )
        : goals;
    if (filter === "active")
      visible = visible.filter((goal) =>
        goal.steps.some((step) => !step.completed),
      );
    if (filter === "done")
      visible = visible.filter(
        (goal) =>
          goal.steps.length > 0 && goal.steps.every((step) => step.completed),
      );
    if (categoryFilter !== null)
      visible = visible.filter((goal) => goal.category === categoryFilter);
    return visible;
  }, [categoryFilter, filter, goals, page]);

  const boardGoals = useMemo(
    () => filteredGoals.filter((goal) => goal.isOnBoard !== false),
    [filteredGoals],
  );
  const goalsToPin = useMemo(
    () => filteredGoals.filter((goal) => goal.isOnBoard === false),
    [filteredGoals],
  );
  const displayedGoals =
    page === "home" && goalView === "wall" ? boardGoals : filteredGoals;
  const sortedGoals = useMemo(() => {
    const direction = sortDirection === "asc" ? 1 : -1;
    return [...filteredGoals].sort((left, right) => {
      if (goalSortBy === "deadline") {
        const leftDeadline = left.deadline || `${BOARD_YEAR}-12-31`;
        const rightDeadline = right.deadline || `${BOARD_YEAR}-12-31`;
        return direction * leftDeadline.localeCompare(rightDeadline);
      }

      if (goalSortBy === "category") {
        return (
          direction *
          left.category.localeCompare(right.category, "fr", {
            sensitivity: "base",
          })
        );
      }

      const getStatusOrder = (goal: Goal) => {
        const completedSteps = goal.steps.filter((step) => step.completed).length;
        if (goal.steps.length === 0 || completedSteps === 0) return 0;
        return completedSteps === goal.steps.length ? 2 : 1;
      };
      return direction * (getStatusOrder(left) - getStatusOrder(right));
    });
  }, [filteredGoals, goalSortBy, sortDirection]);

  function startWallQuoteEdit() {
    setWallQuoteDraft(wallQuote);
    setIsEditingWallQuote(true);
  }

  function saveWallQuote() {
    const nextQuote = wallQuoteDraft.trim();
    setWallQuote(nextQuote);
    setIsEditingWallQuote(false);
  }

  function cancelWallQuoteEdit() {
    setWallQuoteDraft(wallQuote);
    setIsEditingWallQuote(false);
  }

  function handleGoalBoardToggle(goalId: string, isOnBoard: boolean) {
    setGoalOnBoard(goalId, isOnBoard);
    if (!isOnBoard) {
      setExpandedWallGoalId((current) =>
        current === goalId ? null : current,
      );
    }
  }

  function renderWallCards(columnIndex: number) {
    return boardGoals.flatMap((goal, wallIndex) =>
      (wallIndex + 1) % 3 === columnIndex
        ? [
            <GoalWallCard
              key={goal.id}
              goal={goal}
              wallIndex={wallIndex}
              expanded={expandedWallGoalId === goal.id}
              onToggleBoard={handleGoalBoardToggle}
              onToggleExpand={() =>
                setExpandedWallGoalId((current) =>
                  current === goal.id ? null : goal.id,
                )
              }
              onToggleStep={toggleStep}
              onDelete={deleteGoal}
              onEdit={(goal, imageAspectRatio) => {
                setEditingGoal(goal);
                setCropAspectRatio(imageAspectRatio);
                setIsFormOpen(true);
              }}
            />,
          ]
        : [],
    );
  }

  function getCurrentCropAspectRatio() {
    const imageWrap = document.querySelector<HTMLElement>(".goal-image-wrap");
    const bounds = imageWrap?.getBoundingClientRect();
    return bounds && bounds.height > 0
      ? bounds.width / bounds.height
      : DEFAULT_CROP_ASPECT_RATIO;
  }

  function openNewGoalForm() {
    setEditingGoal(null);
    setCropAspectRatio(getCurrentCropAspectRatio());
    setIsFormOpen(true);
  }

  function closeGoalForm() {
    setIsFormOpen(false);
    setEditingGoal(null);
  }

  function openPinGoalsPicker() {
    setSelectedGoalIds([]);
    setIsPinGoalsOpen(true);
  }

  function closePinGoalsPicker() {
    setIsPinGoalsOpen(false);
    setSelectedGoalIds([]);
  }

  function toggleGoalSelection(goalId: string) {
    setSelectedGoalIds((current) =>
      current.includes(goalId)
        ? current.filter((id) => id !== goalId)
        : [...current, goalId],
    );
  }

  function pinSelectedGoals() {
    selectedGoalIds.forEach((goalId) => setGoalOnBoard(goalId, true));
    closePinGoalsPicker();
  }

  function handleSaveGoal(input: CreateGoalInput) {
    if (editingGoal) {
      updateGoal(editingGoal.id, input);
    } else {
      addGoal(input);
    }
    closeGoalForm();
  }
  
  if (
    isProfileLoading ||
    areGoalsLoading ||
    areVictoriesLoading ||
    isWallQuoteLoading
  ) {
    return (
      <main className="auth-page">
        <p role="status">Chargement de tes données…</p>
      </main>
    );
  }

  if (!profile) {
    return (
      <main className="auth-page">
        <section className="auth-card">
          <h1>Impossible d’ouvrir ton profil</h1>
          <p className="storage-error" role="alert">
            {profileError ?? "Le profil utilisateur est indisponible."}
          </p>
          <button type="button" onClick={onSignOut}>Se déconnecter</button>
        </section>
      </main>
    );
  }

  return (
    <TooltipProvider>
      <SidebarProvider
        className="app-shell"
        style={
          {
            "--sidebar-width": "218px",
            "--sidebar-width-icon": "76px",
          } as CSSProperties
        }
      >
        <Sidebar
          active={page}
          onOpenProfile={() => setIsProfileOpen(true)}
          onNavigate={(nextPage) => {
            setPage(nextPage);
            setFilter("all");
            setCategoryFilter(null);
          }}
        />
        <SidebarInset className="main-content">
          <SidebarTrigger
            className="mobile-sidebar-trigger"
            aria-label="Ouvrir la navigation"
            title="Ouvrir la navigation"
          />
        <div hidden={page !== "pixels"}>
          <YearInPixelsPage userId={userId} />
        </div>
        {persistenceError && (
          <p className="storage-error" role="alert">
            {persistenceError}
          </p>
        )}

        {page === "pixels" ? null : page === "bilan" ? (
          <BilanPage goals={goals} victories={victories} />
        ) : page === "victories" ? (
          <VictoriesPage victories={victories} addVictory={addVictory} />
        ) : (
          <>
            <section className="welcome-section">
              <div>
                <p className="date-label">{today.toUpperCase()}</p>
                <h1>
                  Bonjour, {profile.username}
                </h1>
          
              </div>
              <div className="welcome-stamp" aria-hidden="true">
              <svg xmlns="http://www.w3.org/2000/svg" x="0px" y="0px" width="100" height="100" viewBox="0 0 100 100">
<circle cx="78" cy="14" r="1" fill="#f1bc19"></circle><circle cx="50" cy="50" r="38" fill="#f9dbd2"></circle><circle cx="84" cy="16" r="4" fill="#f1bc19"></circle><circle cx="14" cy="26" r="2" fill="#ee3e54"></circle><circle cx="78" cy="77" r="2" fill="#fbcd59"></circle><circle cx="17" cy="78" r="4" fill="#fbcd59"></circle><circle cx="24" cy="83" r="2" fill="#ee3e54"></circle><circle cx="64.483" cy="78.517" r="2.483" fill="#fff"></circle><circle cx="16" cy="48" r="1" fill="#fff"></circle><circle cx="86" cy="31" r="1" fill="#f1bc19"></circle><circle cx="84" cy="45" r="2" fill="#fff"></circle><circle cx="37" cy="68.525" r="3.25" fill="#fff"></circle><circle cx="63" cy="68.525" r="3.25" fill="#fff"></circle><circle cx="37" cy="68.525" r="3.25" fill="none" stroke="#472b29" stroke-linejoin="round" stroke-miterlimit="10" stroke-width="1.4"></circle><path fill="#f5e690" stroke="#472b29" stroke-linecap="round" stroke-linejoin="round" stroke-miterlimit="10" stroke-width=".5" d="M33.75,68.525c0-4.631,2.6-10.034,4.55-12.35c1.138,0,1.95,0,1.95,0v12.35H33.75z"></path><circle cx="63" cy="68.525" r="3.25" fill="none" stroke="#472b29" stroke-linejoin="round" stroke-miterlimit="10" stroke-width="1.4"></circle><path fill="#f5e690" stroke="#472b29" stroke-linecap="round" stroke-linejoin="round" stroke-miterlimit="10" stroke-width=".5" d="M66.25,68.525c0-4.631-2.6-10.035-4.55-12.35c-1.137,0-1.95,0-1.95,0v12.35H66.25z"></path><path fill="none" stroke="#472b29" stroke-linejoin="round" stroke-miterlimit="10" stroke-width="1.4" d="M33.75,68.525 c0-4.631,2.6-10.034,4.55-12.35c1.138,0,1.95,0,1.95,0v12.35H33.75z"></path><path fill="none" stroke="#472b29" stroke-linejoin="round" stroke-miterlimit="10" stroke-width="1.4" d="M66.25,68.525 c0-4.631-2.6-10.035-4.55-12.35c-1.137,0-1.95,0-1.95,0v12.35H66.25z"></path><path fill="#f5e690" stroke="#472b29" stroke-linecap="round" stroke-linejoin="round" stroke-miterlimit="10" stroke-width=".5" d="M59.687,77.625c1.663-2.907,2.663-6.57,2.663-10.562c0-9.424-5.53-17.37-12.35-17.37s-12.35,7.946-12.35,17.37 c0,3.992,1,7.656,2.663,10.562H59.687z"></path><ellipse cx="34.409" cy="38.93" fill="#836f61" stroke="#472b29" stroke-linecap="round" stroke-linejoin="round" stroke-miterlimit="10" stroke-width=".5" rx="11.375" ry="6.102" transform="rotate(-67.04 34.409 38.93)"></ellipse><ellipse cx="65.59" cy="38.934" fill="#836f61" stroke="#472b29" stroke-linecap="round" stroke-linejoin="round" stroke-miterlimit="10" stroke-width=".5" rx="6.102" ry="11.375" transform="rotate(-22.96 65.588 38.932)"></ellipse><ellipse cx="34.409" cy="38.93" fill="none" stroke="#472b29" stroke-linejoin="round" stroke-miterlimit="10" stroke-width="1.4" rx="11.375" ry="6.102" transform="rotate(-67.04 34.409 38.93)"></ellipse><path fill="none" stroke="#472b29" stroke-linejoin="round" stroke-miterlimit="10" stroke-width="1.4" d="M59.687,77.625 c1.663-2.907,2.663-6.57,2.663-10.562c0-9.424-5.53-17.37-12.35-17.37s-12.35,7.946-12.35,17.37c0,3.992,1,7.656,2.663,10.562 H59.687z"></path><ellipse cx="65.59" cy="38.934" fill="none" stroke="#472b29" stroke-linejoin="round" stroke-miterlimit="10" stroke-width="1.4" rx="6.102" ry="11.375" transform="rotate(-22.96 65.588 38.932)"></ellipse><path fill="#f5e690" stroke="#472b29" stroke-linecap="round" stroke-linejoin="round" stroke-miterlimit="10" stroke-width=".5" d="M66.646,42.061c0.583-1.488,0.904-3.08,0.904-4.736c0-8.257-7.857-14.95-17.55-14.95s-17.55,6.693-17.55,14.95 c0,1.656,0.321,3.247,0.904,4.737c-1.405,1.592-2.204,3.409-2.204,5.338c0,6.282,8.44,11.375,18.85,11.375S68.85,53.682,68.85,47.4 C68.85,45.47,68.051,43.653,66.646,42.061z"></path><path fill="#fff" d="M63.325,44.439C63.325,38.156,57.359,31.8,50,31.8s-13.325,6.356-13.325,12.639 S42.641,54.55,50,54.55S63.325,50.721,63.325,44.439z"></path><path fill="none" stroke="#472b29" stroke-linecap="round" stroke-linejoin="round" stroke-miterlimit="10" stroke-width=".5" d="M63.325,44.439C63.325,38.156,57.359,31.8,50,31.8s-13.325,6.356-13.325,12.639S42.641,54.55,50,54.55 S63.325,50.721,63.325,44.439z"></path><path fill="none" stroke="#472b29" stroke-linejoin="round" stroke-miterlimit="10" stroke-width="1.4" d="M66.646,42.061 c0.583-1.488,0.904-3.08,0.904-4.736c0-8.257-7.857-14.95-17.55-14.95s-17.55,6.693-17.55,14.95c0,1.656,0.321,3.247,0.904,4.737 c-1.405,1.592-2.204,3.409-2.204,5.338c0,6.282,8.44,11.375,18.85,11.375S68.85,53.682,68.85,47.4 C68.85,45.47,68.051,43.653,66.646,42.061z"></path><path fill="none" stroke="#472b29" stroke-linecap="round" stroke-linejoin="round" stroke-miterlimit="10" stroke-width=".5" d="M60.041,28.684c2.777,2.178,4.509,5.246,4.509,8.641"></path><path fill="none" stroke="#472b29" stroke-linecap="round" stroke-linejoin="round" stroke-miterlimit="10" stroke-width=".5" d="M55.012,26.106c1.225,0.37,2.373,0.872,3.418,1.485"></path><path fill="none" stroke="#472b29" stroke-linecap="round" stroke-linejoin="round" stroke-miterlimit="10" stroke-width=".5" d="M50,25.375c0.938,0,1.855,0.073,2.744,0.213"></path><circle cx="46.75" cy="41.55" r="1.3" fill="#836f61" stroke="#472b29" stroke-linecap="round" stroke-linejoin="round" stroke-miterlimit="10" stroke-width=".5"></circle><circle cx="53.25" cy="41.55" r="1.3" fill="#836f61" stroke="#472b29" stroke-linecap="round" stroke-linejoin="round" stroke-miterlimit="10" stroke-width=".5"></circle><path fill="#f5e690" stroke="#472b29" stroke-linecap="round" stroke-linejoin="round" stroke-miterlimit="10" stroke-width=".5" d="M59.619,77.625c0.593,0,1.152-0.306,1.439-0.816c0.709-1.26,1.129-2.799,1.129-4.465c0-4.263-2.728-7.719-6.094-7.719 c-3.366,0-6.094,3.455-6.094,7.719c0,1.666,0.419,3.204,1.129,4.465c0.287,0.511,0.846,0.816,1.439,0.816H59.619z"></path><path fill="#f5e690" stroke="#472b29" stroke-linecap="round" stroke-linejoin="round" stroke-miterlimit="10" stroke-width=".5" d="M47.397,77.625c0.601,0,1.167-0.306,1.459-0.816c0.719-1.26,1.144-2.8,1.144-4.465c0-4.263-2.764-7.719-6.175-7.719 c-3.411,0-6.175,3.455-6.175,7.719c0,1.666,0.425,3.204,1.144,4.465c0.291,0.511,0.857,0.816,1.459,0.816H47.397z"></path><path fill="#836f61" stroke="#472b29" stroke-linecap="round" stroke-linejoin="round" stroke-miterlimit="10" stroke-width=".5" d="M51.625,44.475c0-0.718-0.907-1.625-1.625-1.625s-1.625,0.907-1.625,1.625c0,0.718,0.907,0.975,1.625,0.975 S51.625,45.193,51.625,44.475z"></path><circle cx="46.75" cy="41.55" r="1.3" fill="none" stroke="#472b29" stroke-linecap="round" stroke-linejoin="round" stroke-miterlimit="10" stroke-width=".5"></circle><circle cx="53.25" cy="41.55" r="1.3" fill="none" stroke="#472b29" stroke-linecap="round" stroke-linejoin="round" stroke-miterlimit="10" stroke-width=".5"></circle><path fill="none" stroke="#472b29" stroke-linecap="round" stroke-linejoin="round" stroke-miterlimit="10" stroke-width=".5" d="M51.625,44.475c0-0.718-0.907-1.625-1.625-1.625s-1.625,0.907-1.625,1.625c0,0.718,0.907,0.975,1.625,0.975 S51.625,45.193,51.625,44.475z"></path><line x1="51.95" x2="51.95" y1="58.775" y2="64.625" fill="none" stroke="#472b29" stroke-linecap="round" stroke-linejoin="round" stroke-miterlimit="10" stroke-width="1.4"></line><circle cx="51.95" cy="65.275" r=".975" fill="#f5905f"></circle><circle cx="51.95" cy="65.275" r=".975" fill="none" stroke="#472b29" stroke-linecap="round" stroke-linejoin="round" stroke-miterlimit="10" stroke-width=".5"></circle><g><path fill="#f27e97" d="M53.9,46.614v1.761c0,1.079-0.871,1.95-1.95,1.95c-1.079,0-1.95-0.871-1.95-1.95v-1.209 L53.9,46.614z"></path></g><path fill="none" stroke="#472b29" stroke-linejoin="round" stroke-miterlimit="10" stroke-width="1.4" d="M59.619,77.625 c0.593,0,1.152-0.306,1.439-0.816c0.709-1.26,1.129-2.799,1.129-4.465c0-4.263-2.728-7.719-6.094-7.719 c-3.366,0-6.094,3.455-6.094,7.719c0,1.666,0.419,3.204,1.129,4.465c0.287,0.511,0.846,0.816,1.439,0.816H59.619z"></path><path fill="none" stroke="#472b29" stroke-linejoin="round" stroke-miterlimit="10" stroke-width="1.4" d="M47.397,77.625 c0.601,0,1.167-0.306,1.459-0.816c0.719-1.26,1.144-2.8,1.144-4.465c0-4.263-2.764-7.719-6.175-7.719 c-3.411,0-6.175,3.455-6.175,7.719c0,1.666,0.425,3.204,1.144,4.465c0.291,0.511,0.857,0.816,1.459,0.816H47.397z"></path><line x1="46.101" x2="55.202" y1="47.618" y2="46.337" fill="none" stroke="#472b29" stroke-linecap="round" stroke-linejoin="round" stroke-miterlimit="10" stroke-width=".5"></line><path fill="none" stroke="#472b29" stroke-linecap="round" stroke-linejoin="round" stroke-miterlimit="10" stroke-width=".5" d="M53.9,46.614v1.762c0,1.077-0.873,1.95-1.95,1.95h0c-1.077,0-1.95-0.873-1.95-1.95v-1.229"></path><line x1="51.95" x2="51.95" y1="46.795" y2="48.469" fill="none" stroke="#472b29" stroke-linecap="round" stroke-linejoin="round" stroke-miterlimit="10" stroke-width=".5"></line><line x1="48.05" x2="48.05" y1="58.715" y2="62.605" fill="none" stroke="#472b29" stroke-linecap="round" stroke-linejoin="round" stroke-miterlimit="10" stroke-width="1.4"></line><g><circle cx="48.05" cy="63.325" r=".975" fill="#f5905f"></circle></g><g><circle cx="48.05" cy="63.325" r=".975" fill="none" stroke="#472b29" stroke-linecap="round" stroke-linejoin="round" stroke-miterlimit="10" stroke-width=".5"></circle></g>
</svg>
              </div>
            </section>

            <section
              className="overview-panel"
              aria-label="Progression annuelle"
            >
              <div className="overview-main">
                <div className="overview-progress-summary">
                  <div className="overall-number">
                    {stats.percentage}
                    <span>%</span>
                  </div>
                  <div className="overview-progress-copy">
                    <strong>Progression de l’année</strong>
                    <span>
                      {stats.completedSteps} étapes cochées sur{" "}
                      {stats.totalSteps}
                    </span>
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
                <strong>{upcomingDeadline?.month ?? "—"}</strong>
                <span>
                  {upcomingDeadline?.goals.map((goal) => goal.title).join(", ") ??
                    "Aucune échéance"}
                </span>
              </div>
            </section>

            <section className="goals-section">
              <div className="goals-heading">
                <div>
                  <h2>
                    {page === "archive"
                      ? "Mes petites victoires"
                      : page === "home" && goalView === "wall"
                        ? "Mon mur de rêves"
                        : "Mes objectifs"}{" "}
                    <span>✧</span>
                  </h2>
                </div>
                <div className="goals-actions">
                  <button
                    className="button button--reset"
                    onClick={() => setIsResetOpen(true)}
                  >
                    <RotateCcw size={15} /> Réinitialiser
                  </button>
                  <button
                    className="button button--primary add-goal-button"
                    onClick={openNewGoalForm}
                  >
                    <Plus size={17} /> Ajouter un objectif
                  </button>
                </div>
              </div>

              <div className="filter-row">
                <div className="filter-controls">
                  <div
                    className="filter-tabs"
                    role="group"
                    aria-label="Filtrer les objectifs"
                  >
                    {(
                      [
                        { id: "all", label: "Tous" },
                        { id: "active", label: "En cours" },
                        { id: "done", label: "Terminés" },
                      ] as const
                    ).map((item) => (
                      <button
                        key={item.id}
                        className={
                          filter === item.id
                            ? "filter-tab is-selected"
                            : "filter-tab"
                        }
                        onClick={() => setFilter(item.id)}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                  <select
                    className="category-filter"
                    aria-label="Filtrer par catégorie"
                    value={categoryFilter ?? ""}
                    onChange={(event) => {
                      const selectedCategory = availableCategories.find(
                        (category) => category === event.target.value,
                      );
                      setCategoryFilter(selectedCategory ?? null);
                    }}
                  >
                    <option value="">Toutes catégories</option>
                    {availableCategories.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                  {!(page === "home" && goalView === "wall") && (
                    <div className="goal-sort-controls">
                      <select
                        className="category-filter goal-sort-select"
                        aria-label="Trier les objectifs par"
                        value={goalSortBy}
                        onChange={(event) => {
                          const option = goalSortOptions.find(
                            ({ value }) => value === event.target.value,
                          );
                          if (option) setGoalSortBy(option.value);
                        }}
                      >
                        {goalSortOptions.map((option) => (
                          <option key={option.value} value={option.value}>
                            {`Trier par : ${option.label}`}
                          </option>
                        ))}
                      </select>
                      <button
                        className="sort-direction-button"
                        type="button"
                        aria-label={`Ordre ${sortDirection === "asc" ? "croissant" : "décroissant"}`}
                        title={`Ordre ${sortDirection === "asc" ? "croissant" : "décroissant"}`}
                        onClick={() =>
                          setSortDirection((current) =>
                            current === "asc" ? "desc" : "asc",
                          )
                        }
                      >
                        {sortDirection === "asc" ? (
                          <ArrowUp size={14} aria-hidden="true" />
                        ) : (
                          <ArrowDown size={14} aria-hidden="true" />
                        )}
                        {sortDirection === "asc" ? "Croissant" : "Décroissant"}
                      </button>
                    </div>
                  )}
                </div>
                <div className="filter-tools">
                  <span className="goal-count">
                    {displayedGoals.length}{" "}
                    {displayedGoals.length > 1 ? "objectifs" : "objectif"}
                  </span>
                  {page === "home" && (
                    <div className="goal-view-tabs" role="group" aria-label="Affichage des objectifs">
                      <button
                        className={`goal-view-tab${goalView === "grid" ? " is-selected" : ""}`}
                        type="button"
                        aria-pressed={goalView === "grid"}
                        onClick={() => setGoalView("grid")}
                      >
                        <LayoutGrid size={15} /> Grille
                      </button>
                      <button
                        className={`goal-view-tab${goalView === "wall" ? " is-selected" : ""}`}
                        type="button"
                        aria-pressed={goalView === "wall"}
                        onClick={() => {
                          setGoalView("wall");
                          setExpandedWallGoalId(null);
                        }}
                      >
                        <Image size={15} /> Mur
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {displayedGoals.length > 0 ? (
                page === "home" && goalView === "wall" ? (
                  <div className="goal-wall">
                    <div className="goal-wall-column">
                      <div className="goal-wall-decorations">
                        <div
                          className="goal-wall-year-stamp"
                          role="img"
                          aria-label="Mon année 2027"
                        >
                          <span>mon année</span>
                          <strong>2027</strong>
                        </div>
                        <aside
                          className="goal-wall-quote"
                          role={isEditingWallQuote ? undefined : "button"}
                          tabIndex={isEditingWallQuote ? undefined : 0}
                          aria-label={
                            isEditingWallQuote
                              ? undefined
                              : `Modifier la citation : ${wallQuote}`
                          }
                          title={
                            isEditingWallQuote
                              ? undefined
                              : "Double-clique pour modifier la citation"
                          }
                          onDoubleClick={() => {
                            if (!isEditingWallQuote) startWallQuoteEdit();
                          }}
                          onKeyDown={(event) => {
                            if (
                              !isEditingWallQuote &&
                              (event.key === "Enter" || event.key === " ")
                            ) {
                              event.preventDefault();
                              startWallQuoteEdit();
                            }
                          }}
                        >
                          {isEditingWallQuote ? (
                            <textarea
                              className="goal-wall-quote-editor"
                              aria-label="Modifier la citation"
                              autoFocus
                              rows={Math.min(
                                8,
                                Math.max(2, wallQuoteDraft.split("\n").length),
                              )}
                              value={wallQuoteDraft}
                              onChange={(event) =>
                                setWallQuoteDraft(event.target.value)
                              }
                              onBlur={saveWallQuote}
                              onKeyDown={(event) => {
                                if (event.key === "Escape") {
                                  event.preventDefault();
                                  cancelWallQuoteEdit();
                                } else if (
                                  event.key === "Enter" &&
                                  (event.ctrlKey || event.metaKey)
                                ) {
                                  event.preventDefault();
                                  saveWallQuote();
                                }
                              }}
                            />
                          ) : (
                            <p className="goal-wall-quote-text">{wallQuote}</p>
                          )}
                        </aside>
                      </div>
                      {renderWallCards(0)}
                    </div>
                    <div className="goal-wall-column">{renderWallCards(1)}</div>
                    <div className="goal-wall-column">
                      {renderWallCards(2)}
                      <button
                        className="goal-wall-add"
                        type="button"
                        onClick={openPinGoalsPicker}
                      >
                        <Plus size={24} />
                        <strong>Épingler un objectif</strong>
                        <span>Ajoute une nouvelle intention au mur</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="goals-grid">
                    {sortedGoals.map((goal) => (
                      <GoalCard
                        key={goal.id}
                        goal={goal}
                        onToggleStep={toggleStep}
                        onDelete={deleteGoal}
                        isOnBoard={goal.isOnBoard !== false}
                        onToggleBoard={handleGoalBoardToggle}
                        onEdit={(goal, imageAspectRatio) => {
                          setEditingGoal(goal);
                          setCropAspectRatio(imageAspectRatio);
                          setIsFormOpen(true);
                        }}
                      />
                    ))}
                  </div>
                )
              ) : (
                <div className="empty-state">
                  <span>✿</span>
                  <h3>Tout commence par une intention.</h3>
                  <p>
                    {page === "home" && goalView === "wall"
                      ? "Aucun objectif sur le board. Tu peux en ajouter depuis la grille."
                      : "Aucun objectif dans cette vue pour le moment."}
                  </p>
                  {page === "home" && (
                    <button
                      className="button button--primary"
                      onClick={openNewGoalForm}
                    >
                      Créer un objectif <ArrowUpRight size={16} />
                    </button>
                  )}
                  {page === "home" && goalView === "wall" && (
                    <button
                      className="button button--ghost"
                      onClick={openPinGoalsPicker}
                    >
                      Épingler un objectif
                    </button>
                  )}
                </div>
              )}
            </section>

            <footer className="motivation-banner">
              <span className="motivation-flower">✿</span>
              <div>
                <p>Tu es en train de faire de belles choses.</p>
                <span>Un pas après l'autre, à ton rythme. ♡</span>
              </div>
              <span className="motivation-sparkle">✧</span>
            </footer>
            <p className="page-footer">
              FAIT AVEC <span>♥</span> ET UN PEU DE RÊVERIE
            </p>
          </>
        )}
        </SidebarInset>

      {(page === "home" || page === "archive") && (
        <button
          className="floating-add"
          onClick={openNewGoalForm}
          aria-label="Ajouter un objectif"
        >
          <Plus size={25} />
        </button>
      )}
      {isFormOpen && (
        <Modal
          title={
            editingGoal
              ? "Modifier mon objectif ✿"
              : "Un nouveau rêve à planter ✿"
          }
          onClose={closeGoalForm}
        >
          <GoalForm
            key={editingGoal?.id ?? "new-goal"}
            initialGoal={editingGoal ?? undefined}
            cropAspectRatio={cropAspectRatio}
            categories={availableCategories}
            onSubmit={handleSaveGoal}
            onCancel={closeGoalForm}
          />
        </Modal>
      )}
      {isPinGoalsOpen && (
        <Modal
          title="Épingler des objectifs"
          onClose={closePinGoalsPicker}
        >
          <div className="goal-pin-picker">
            {goalsToPin.length > 0 ? (
              <div className="goal-pin-list">
                {goalsToPin.map((goal) => (
                  <label className="goal-pin-option" key={goal.id}>
                    <input
                      type="checkbox"
                      checked={selectedGoalIds.includes(goal.id)}
                      onChange={() => toggleGoalSelection(goal.id)}
                    />
                    <span>
                      <strong>{goal.title}</strong>
                      <small>{goal.category}</small>
                    </span>
                  </label>
                ))}
              </div>
            ) : (
              <p className="goal-pin-empty">
                Aucun objectif à épingler dans cette vue.
              </p>
            )}
            <div className="form-actions">
              <button
                className="button button--ghost"
                onClick={closePinGoalsPicker}
              >
                Annuler
              </button>
              <button
                className="button button--primary"
                disabled={selectedGoalIds.length === 0}
                onClick={pinSelectedGoals}
              >
                Épingler {selectedGoalIds.length} objectif
                {selectedGoalIds.length === 1 ? "" : "s"}
              </button>
            </div>
          </div>
        </Modal>
      )}
      {isResetOpen && (
        <Modal
          title="Réinitialiser le vision board ?"
          onClose={() => setIsResetOpen(false)}
        >
          <div className="reset-confirmation">
            <p>
              Cette action supprimera tous tes objectifs et toute leur
              progression. Elle est irréversible.
            </p>
            <div className="form-actions">
              <button
                className="button button--ghost"
                onClick={() => setIsResetOpen(false)}
              >
                Annuler
              </button>
              <button
                className="button button--danger"
                onClick={() => {
                  resetGoals();
                  setIsResetOpen(false);
                  setPage("home");
                  setFilter("all");
                }}
              >
                Réinitialiser le board
              </button>
            </div>
          </div>
        </Modal>
      )}
      {isProfileOpen && (
        <Modal
          title="Profil et paramètres"
          onClose={() => setIsProfileOpen(false)}
        >
          <ProfileSettings
            email={email}
            profile={profile}
            error={profileError}
            onSaveUsername={saveUsername}
            onUploadAvatar={uploadAvatar}
            onSignOut={onSignOut}
          />
        </Modal>
      )}
      </SidebarProvider>
    </TooltipProvider>
  );
}
