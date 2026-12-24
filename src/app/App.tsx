import { useLayoutEffect, useMemo, useState, type CSSProperties } from "react";
import Banner from "@/assets/motivation-banner.jpg";
import {
  ArrowUpRight,
  ArrowUp,
  ArrowDown,
  LayoutGrid,
  Image,
  Plus,
  RotateCcw,
  Search,
} from "lucide-react";
import { Sidebar } from "../components/layout/Sidebar";
import { availablePage, type Page } from "../components/layout/navigation";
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
import { ArcWorkspace } from "../features/arcs/components/ArcsPage";
import type { Arc } from "../features/arcs/types/arc";
import { DashboardPage } from "../features/dashboard/DashboardPage";
import { RoutinesPage } from "../features/dashboard/RoutinesPage";
import { EMPTY_DASHBOARD, EMPTY_ROUTINES, type DashboardData, type Routine } from "../features/dashboard/types";
import { useGoogleCalendar } from "../features/dashboard/useGoogleCalendar";
import { useToday } from "../hooks/useToday";
import { WishlistPage } from "../features/wishlist/components/WishlistPage";
import { useGoals } from "../features/goals/hooks/useGoals";
import { searchGoals } from "../features/goals/services/goalSearch";
import { useVictories } from "../features/victories/hooks/useVictories";
import { useUserDocument } from "../hooks/useUserDocument";
import { useAuthSession } from "../features/auth/hooks/useAuthSession";
import { useProfile } from "../features/auth/hooks/useProfile";
import { useHiddenPages } from "../features/auth/hooks/useHiddenPages";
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
const goalSortOptions = [
  { value: "deadline", label: "Date d’échéance" },
  { value: "status", label: "Statut" },
  { value: "category", label: "Catégorie" },
] as const;
type GoalSortBy = (typeof goalSortOptions)[number]["value"];
type SortDirection = "asc" | "desc";
const DEFAULT_CROP_ASPECT_RATIO = 2.4;
const DEFAULT_WALL_QUOTE = "Un petit pas chaque jour, et l'année est à moi.";
const EMPTY_ARCS: Arc[] = [];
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
      key={session.user.id}
      userId={session.user.id}
      onSignOut={() => void signOut()}
    />
  );
}

interface AuthenticatedAppProps {
  userId: string;
  onSignOut: () => void;
}

function AuthenticatedApp({ userId, onSignOut }: AuthenticatedAppProps) {
  const calendar = useGoogleCalendar(useToday());
  const {
    profile,
    isLoading: isProfileLoading,
    error: profileError,
    uploadAvatar,
    updateUsername,
    updatePalette,
  } = useProfile(userId);
  const palette = profile?.palette;
  useLayoutEffect(() => {
    if (palette) document.documentElement.dataset.palette = palette;
    return () => { delete document.documentElement.dataset.palette; };
  }, [palette]);
  const {
    hiddenPages,
    isLoading: areHiddenPagesLoading,
    loadError: hiddenPagesLoadError,
    saveError: hiddenPagesSaveError,
    isSaving: areHiddenPagesSaving,
    setPageHidden,
  } = useHiddenPages(userId);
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
  const { data: arcs, setData: setArcs, error: arcsError, isLoading: areArcsLoading, isLoaded: areArcsLoaded } = useUserDocument<Arc[]>(userId, "arcs", EMPTY_ARCS);
  const { data: routines, setData: setRoutines, error: routinesError, isLoading: areRoutinesLoading, isLoaded: areRoutinesLoaded } = useUserDocument<Routine[]>(userId, "routines", EMPTY_ROUTINES);
  const { data: dashboard, setData: setDashboard, error: dashboardError, isLoading: isDashboardLoading, isLoaded: isDashboardLoaded } = useUserDocument<DashboardData>(userId, "dashboard", EMPTY_DASHBOARD);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isPinGoalsOpen, setIsPinGoalsOpen] = useState(false);
  const [selectedGoalIds, setSelectedGoalIds] = useState<string[]>([]);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [cropAspectRatio, setCropAspectRatio] = useState(
    DEFAULT_CROP_ASPECT_RATIO,
  );
  const [isResetOpen, setIsResetOpen] = useState(false);
  const [requestedPage, setPage] = useState<Page | null>("dashboard");
  const page = availablePage(requestedPage, hiddenPages);
  const [filter, setFilter] = useState<Filter>("all");
  const [categoryFilter, setCategoryFilter] = useState<GoalCategory | null>(
    null,
  );
  const [goalSortBy, setGoalSortBy] = useState<GoalSortBy>("deadline");
  const [sortDirection, setSortDirection] = useState<SortDirection>("asc");
  const [goalView, setGoalView] = useState<"grid" | "wall">("grid");
  const [goalSearch, setGoalSearch] = useState("");
  const [expandedWallGoalId, setExpandedWallGoalId] = useState<string | null>(
    null,
  );
  const [wallQuoteDraft, setWallQuoteDraft] = useState("");
  const [isEditingWallQuote, setIsEditingWallQuote] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const persistenceError = hiddenPagesSaveError ?? storageError ?? victoriesError ?? wallQuoteError ?? arcsError ?? routinesError ?? dashboardError;

  async function changePageVisibility(target: Page, hidden: boolean) {
    const saved = await setPageHidden(target, hidden);
    if (!saved) return;
    const nextHiddenPages = hidden
      ? [...hiddenPages, target]
      : hiddenPages.filter((item) => item !== target);
    setPage((current) => availablePage(availablePage(current, hiddenPages), nextHiddenPages));
  }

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
  const gridGoals = useMemo(
    () => searchGoals(filteredGoals, goalSearch),
    [filteredGoals, goalSearch],
  );
  const displayedGoals =
    page === "home" && goalView === "wall" ? boardGoals : gridGoals;
  const sortedGoals = useMemo(() => {
    const direction = sortDirection === "asc" ? 1 : -1;
    return [...gridGoals].sort((left, right) => {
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
  }, [gridGoals, goalSortBy, sortDirection]);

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
    isWallQuoteLoading ||
    areHiddenPagesLoading
  ) {
    return (
      <main className="auth-page">
        <p role="status">Chargement de tes données…</p>
      </main>
    );
  }

  if (hiddenPagesLoadError) {
    return (
      <main className="auth-page">
        <section className="auth-card">
          <h1>Impossible de charger tes modules</h1>
          <p className="storage-error" role="alert">{hiddenPagesLoadError}</p>
          <button type="button" onClick={() => window.location.reload()}>Réessayer</button>
          <button type="button" onClick={onSignOut}>Se déconnecter</button>
        </section>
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
          hiddenPages={hiddenPages}
          isSaving={areHiddenPagesSaving}
          onHide={(target) => void changePageVisibility(target, true)}
          onOpenProfile={() => setIsProfileOpen(true)}
          onNavigate={(nextPage) => {
            setPage(nextPage);
            setFilter("all");
            setCategoryFilter(null);
            setGoalSearch("");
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
        <div hidden={page !== "arcs"}>
          {areArcsLoading ? <p role="status">Chargement de tes arcs…</p> : areArcsLoaded && <ArcWorkspace arcs={arcs} setArcs={setArcs} />}
        </div>
        <div hidden={page !== "wishlist"}>
          <WishlistPage userId={userId} />
        </div>
        {persistenceError && (
          <p className="storage-error" role="alert">
            {persistenceError}
          </p>
        )}

        {page === null ? (
          <p className="no-visible-pages">Tous les modules sont masqués. Réactive-les dans Profil et paramètres.</p>
        ) : page === "pixels" || page === "arcs" || page === "wishlist" ? null : page === "dashboard" ? (
          areArcsLoading || areRoutinesLoading || isDashboardLoading || areGoalsLoading || areVictoriesLoading ? <p role="status">Chargement du Dashboard…</p> : !areArcsLoaded || !areRoutinesLoaded || !isDashboardLoaded ? null : <DashboardPage username={profile.username} goals={goals} stats={stats} deadline={upcomingDeadline} victoriesCount={victories.length} arcs={arcs} setArcs={setArcs} routines={routines} data={dashboard} setData={setDashboard} onOpenSettings={() => setIsProfileOpen(true)} calendar={calendar} />
        ) : page === "routines" ? (
          areRoutinesLoading ? <p role="status">Chargement de tes routines…</p> : areRoutinesLoaded && <RoutinesPage routines={routines} setRoutines={setRoutines} />
        ) : page === "bilan" ? (
          <BilanPage goals={goals} victories={victories} />
        ) : page === "victories" ? (
          <VictoriesPage victories={victories} addVictory={addVictory} />
        ) : (
          <>
            <section className="welcome-section">
              <div className="welcome-copy">
                <p className="date-label">{today.toUpperCase()}</p>
                <div className="welcome-heading">
                  <h1>Bonjour, {profile.username}</h1>
                  <div className="welcome-stamp">
                    {profile.avatarUrl ? (
                      <img
                        src={profile.avatarUrl}
                        alt={`Photo de profil de ${profile.username}`}
                      />
                    ) : (
                      <span aria-hidden="true">
                        {profile.username.slice(0, 1).toUpperCase()}
                      </span>
                    )}
                  </div>
                </div>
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

              {!(page === "home" && goalView === "wall") && (
                <div
                  className="goal-search"
                  role="search"
                  aria-label="Rechercher des objectifs"
                >
                  <Search size={16} aria-hidden="true" />
                  <input
                    type="search"
                    aria-label="Rechercher par titre ou description"
                    placeholder="Rechercher un objectif…"
                    value={goalSearch}
                    onChange={(event) => setGoalSearch(event.target.value)}
                  />
                </div>
              )}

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
                  <span className="goal-count" aria-live="polite">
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
                  <h3>
                    {!(page === "home" && goalView === "wall") && goalSearch.trim()
                      ? "Aucun résultat"
                      : "Tout commence par une intention."}
                  </h3>
                  <p>
                    {page === "home" && goalView === "wall"
                      ? "Aucun objectif sur le board. Tu peux en ajouter depuis la grille."
                      : goalSearch.trim()
                        ? "Aucun objectif ne correspond à ta recherche ou aux filtres."
                        : "Aucun objectif dans cette vue pour le moment."}
                  </p>
                  {!(page === "home" && goalView === "wall") && goalSearch.trim() ? (
                    <button
                      className="button button--ghost"
                      type="button"
                      onClick={() => setGoalSearch("")}
                    >
                      Effacer la recherche
                    </button>
                  ) : page === "home" ? (
                    <button
                      className="button button--primary"
                      onClick={openNewGoalForm}
                    >
                      Créer un objectif <ArrowUpRight size={16} />
                    </button>
                  ) : null}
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
             
              <div>
                <img src={Banner} className="absolute inset-0 h-full w-full object-cover opacity-30" alt="" />
                <p>Bravo les cops</p>
                <span>2027 ou rien</span>
              </div>
             
            </footer>
            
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
                  setGoalSearch("");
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
            calendar={calendar}
            profile={profile}
            error={hiddenPagesSaveError ?? profileError}
            hiddenPages={hiddenPages}
            isSavingPages={areHiddenPagesSaving}
            onRestorePage={(target) => void changePageVisibility(target, false)}
            onUploadAvatar={uploadAvatar}
            onUpdateUsername={updateUsername}
            onUpdatePalette={updatePalette}
            onSignOut={onSignOut}
          />
        </Modal>
      )}
      </SidebarProvider>
    </TooltipProvider>
  );
}
