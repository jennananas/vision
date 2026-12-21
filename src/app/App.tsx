import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  LayoutGrid,
  List,
  Plus,
  RotateCcw,
  Sparkles,
  Target,
  CheckCircle2,
  CalendarDays,
  Heart,
} from "lucide-react";
import { Sidebar } from "../components/layout/Sidebar";
import { Modal } from "../components/ui/Modal";
import { ProgressBar } from "../components/ui/ProgressBar";
import { GoalCard } from "../features/goals/components/GoalCard";
import { GoalForm } from "../features/goals/components/GoalForm";
import { BilanPage } from "../features/bilan/components/BilanPage";
import { VictoriesPage } from "../features/victories/components/VictoriesPage";
import { YearTimelinePage } from "../features/year/components/YearTimelinePage";
import { useGoals } from "../features/goals/hooks/useGoals";
import { useVictories } from "../features/victories/hooks/useVictories";
import {
  goalCategories,
  type CreateGoalInput,
  type Goal,
  type GoalCategory,
} from "../features/goals/types/goal";

type Filter = "all" | "active" | "done";
type Page = "home" | "archive" | "victories" | "bilan" | "year";
const DEFAULT_CROP_ASPECT_RATIO = 0.72;

export default function App() {
  const {
    goals,
    stats,
    storageError,
    addGoal,
    updateGoal,
    toggleStep,
    deleteGoal,
    resetGoals,
  } = useGoals();
  const { victories, addVictory } = useVictories();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [cropAspectRatio, setCropAspectRatio] = useState(
    DEFAULT_CROP_ASPECT_RATIO,
  );
  const [isResetOpen, setIsResetOpen] = useState(false);
  const [page, setPage] = useState<Page>("home");
  const [filter, setFilter] = useState<Filter>("all");
  const [categoryFilter, setCategoryFilter] = useState<GoalCategory | "all">(
    "all",
  );
  const [goalView, setGoalView] = useState<"grid" | "list">("grid");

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
    if (categoryFilter !== "all")
      visible = visible.filter((goal) => goal.category === categoryFilter);
    return visible;
  }, [categoryFilter, filter, goals, page]);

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

  function handleSaveGoal(input: CreateGoalInput) {
    if (editingGoal) {
      updateGoal(editingGoal.id, input);
    } else {
      addGoal(input);
    }
    closeGoalForm();
  }

  return (
    <div className="app-shell">
      <Sidebar
        active={page}
        onNavigate={(nextPage) => {
          setPage(nextPage);
          setFilter("all");
          setCategoryFilter("all");
        }}
      />
      <main className="main-content">
        <header className="topbar">
          <div className="eyebrow">
            <span className="eyebrow-line" /> TON ESPACE, TON ÉLAN
          </div>
          <button className="avatar" aria-label="Profil">
            M
          </button>
        </header>
        {storageError && (
          <p className="storage-error" role="alert">
            {storageError}
          </p>
        )}

        {page === "year" ? (
          <YearTimelinePage goals={goals} />
        ) : page === "bilan" ? (
          <BilanPage goals={goals} victories={victories} />
        ) : page === "victories" ? (
          <VictoriesPage victories={victories} addVictory={addVictory} />
        ) : (
          <>
            <section className="welcome-section">
              <div>
                <p className="date-label">LUNDI · UNE NOUVELLE PAGE À ÉCRIRE</p>
                <h1>
                  Bonjour, rêveuse <span className="heading-heart">♡</span>
                </h1>
                <p className="welcome-subtitle">
                  Chaque petit pas te rapproche de ce qui compte.{" "}
                  <Sparkles size={16} />
                </p>
              </div>
              <div className="welcome-stamp" aria-hidden="true">
                <span>dream</span>
                <Heart size={20} />
                <span>big</span>
              </div>
            </section>

            <section className="hero-banner">
              <img
                src="https://images.unsplash.com/photo-1490750967868-88aa4486c946?w=1800&q=90"
                alt="Bouquet de fleurs roses"
              />
              <div className="hero-copy">
                <span className="hero-kicker">A LITTLE REMINDER</span>
                <p>
                  Big dreams.
                  <br />
                  Gentle steps.
                </p>
                <span className="hero-underline" />
              </div>
              <span className="hero-deco hero-deco--one">✳</span>
              <span className="hero-deco hero-deco--two">♡</span>
            </section>

            <section
              className="overview-panel"
              aria-label="Progression annuelle"
            >
              <div className="overview-main">
                <div className="section-kicker">
                  <span className="tiny-flower">✿</span> TON ANNÉE EN FLEUR
                </div>
                <div className="overall-number">
                  {stats.percentage}
                  <span>%</span>
                </div>
                <div className="overall-bottom">
                  <span>Progression globale</span>
                  <ProgressBar value={stats.percentage} />
                </div>
              </div>
              <div className="overview-stat">
                <span className="stat-icon stat-icon--rose">
                  <Target size={23} />
                </span>
                <strong>{stats.totalGoals}</strong>
                <span>Objectifs</span>
              </div>
              <div className="overview-stat">
                <span className="stat-icon stat-icon--sage">
                  <CheckCircle2 size={23} />
                </span>
                <strong>
                  {stats.completedSteps}
                  <small> / {stats.totalSteps}</small>
                </strong>
                <span>Étapes cochées</span>
              </div>
              <div className="overview-stat">
                <span className="stat-icon stat-icon--blue">
                  <CalendarDays size={23} />
                </span>
                <strong>2027</strong>
                <span>Mon année</span>
              </div>
            </section>

            <section className="goals-section">
              <div className="goals-heading">
                <div>
                  <p className="section-kicker">
                    IMAGINER · CONSTRUIRE · CÉLÉBRER
                  </p>
                  <h2>
                    {page === "archive"
                      ? "Mes petites victoires"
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
                    value={categoryFilter}
                    onChange={(event) =>
                      setCategoryFilter(
                        goalCategories.find(
                          (category) => category === event.target.value,
                        ) ?? "all",
                      )
                    }
                  >
                    <option value="all">Toutes catégories</option>
                    {goalCategories.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="filter-tools">
                  <span className="goal-count">
                    {filteredGoals.length}{" "}
                    {filteredGoals.length > 1 ? "objectifs" : "objectif"}
                  </span>
                  {page === "home" && (
                    <button
                      className="view-toggle"
                      type="button"
                      aria-label={
                        goalView === "grid"
                          ? "Passer en affichage liste"
                          : "Passer en affichage grille"
                      }
                      title={
                        goalView === "grid"
                          ? "Afficher en liste"
                          : "Afficher en grille"
                      }
                      onClick={() =>
                        setGoalView((current) =>
                          current === "grid" ? "list" : "grid",
                        )
                      }
                    >
                      {goalView === "grid" ? (
                        <List size={17} />
                      ) : (
                        <LayoutGrid size={17} />
                      )}
                    </button>
                  )}
                </div>
              </div>

              {filteredGoals.length > 0 ? (
                <div
                  className={`goals-grid${page === "home" && goalView === "list" ? " goals-grid--list" : ""}`}
                >
                  {filteredGoals.map((goal) => (
                    <GoalCard
                      key={goal.id}
                      goal={goal}
                      onToggleStep={toggleStep}
                      onDelete={deleteGoal}
                      onEdit={(goal, imageAspectRatio) => {
                        setEditingGoal(goal);
                        setCropAspectRatio(imageAspectRatio);
                        setIsFormOpen(true);
                      }}
                    />
                  ))}
                </div>
              ) : (
                <div className="empty-state">
                  <span>✿</span>
                  <h3>Tout commence par une intention.</h3>
                  <p>Aucun objectif dans cette vue pour le moment.</p>
                  {page === "home" && (
                    <button
                      className="button button--primary"
                      onClick={openNewGoalForm}
                    >
                      Créer un objectif <ArrowUpRight size={16} />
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
      </main>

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
            onSubmit={handleSaveGoal}
            onCancel={closeGoalForm}
          />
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
    </div>
  );
}
