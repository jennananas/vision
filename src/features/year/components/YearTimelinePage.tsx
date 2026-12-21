import { useMemo, useState } from "react";
import { CheckCircle2, Flag, MapPin, Sparkles, Target } from "lucide-react";
import { BOARD_YEAR, type Goal } from "../../goals/types/goal";

const months = [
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

interface YearTimelinePageProps {
  goals: Goal[];
}

function getDeadlineMonth(deadline?: string) {
  const month = Number(deadline?.slice(5, 7));
  return Number.isInteger(month) && month >= 1 && month <= 12
    ? month - 1
    : 11;
}

function isGoalComplete(goal: Goal) {
  return goal.steps.length > 0 && goal.steps.every((step) => step.completed);
}

export function YearTimelinePage({ goals }: YearTimelinePageProps) {
  const [openMonthIndex, setOpenMonthIndex] = useState<number | null>(null);
  const today = new Date();
  const currentYear = today.getFullYear();
  const currentMonth =
    currentYear < BOARD_YEAR
      ? 0
      : currentYear > BOARD_YEAR
        ? 11
        : today.getMonth();
  const currentPositionLabel =
    currentYear < BOARD_YEAR
      ? "Tu es ici · avant janvier"
      : currentYear > BOARD_YEAR
        ? "Tu es ici · fin du parcours"
        : "Tu es ici";

  const goalsByMonth = useMemo(() => {
    const grouped = months.map(() => [] as Goal[]);
    goals.forEach((goal) => {
      grouped[getDeadlineMonth(goal.deadline)].push(goal);
    });
    return grouped;
  }, [goals]);

  const completedGoals = goals.filter(isGoalComplete).length;
  const activeCheckpoints = goalsByMonth.filter(
    (monthGoals) => monthGoals.length > 0,
  ).length;

  return (
    <section className="year-page" aria-labelledby="year-title">
      <header className="year-heading">
        <div>
          <p className="section-kicker">UNE ANNÉE · UN GRAND PARCOURS</p>
          <h1 id="year-title">Mon année {BOARD_YEAR}</h1>
          <p>
            Chaque objectif est une étape. Suis ton chemin jusqu’au trésor.
          </p>
        </div>
        <span className="year-heading-icon" aria-hidden="true">
          <Sparkles size={25} />
        </span>
      </header>

      <div className="year-overview">
        <div className="year-overview-stat">
          <Target size={19} />
          <strong>{goals.length}</strong>
          <span>objectifs</span>
        </div>
        <div className="year-overview-stat">
          <CheckCircle2 size={19} />
          <strong>{completedGoals}</strong>
          <span>accomplis</span>
        </div>
        <div className="year-overview-stat">
          <MapPin size={19} />
          <strong>{activeCheckpoints} / 12</strong>
          <span>checkpoints planifiés</span>
        </div>
      </div>

      <section className="treasure-map" aria-label={`Frise de l'année ${BOARD_YEAR}`}>
        <div className="treasure-map-heading">
          <span className="treasure-map-star" aria-hidden="true">✦</span>
          <div>
            <p className="section-kicker">TON PARCOURS</p>
            <h2>12 mois pour faire éclore tes rêves</h2>
          </div>
          <Flag className="treasure-map-flag" size={23} aria-hidden="true" />
        </div>

        <div className="year-timeline">
          <svg
            className="timeline-trail"
            viewBox="0 0 1000 1000"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              className="timeline-trail-wide"
              d="M125 63 H875 C930 63 930 312 875 312 H125 C70 312 70 562 125 562 H875"
            />
            <path
              className="timeline-trail-compact"
              d="M250 40 H750 C800 40 800 180 750 180 H250 C200 180 200 320 250 320 H750 C800 320 800 460 750 460 H250 C200 460 200 600 250 600 H750 C800 600 800 740 750 740 H250"
            />
          </svg>
          {months.map((month, index) => {
            const monthGoals = goalsByMonth[index];
            const row = Math.floor(index / 4) + 1;
            const column =
              row % 2 === 1 ? (index % 4) + 1 : 4 - (index % 4);
            const allComplete =
              monthGoals.length > 0 && monthGoals.every(isGoalComplete);
            const completedMonthGoals = monthGoals.filter(isGoalComplete).length;
            const isCurrentMonth = index === currentMonth;

            return (
              <article
                className={`timeline-month${isCurrentMonth ? " is-current-position" : ""}`}
                key={month}
                style={{ gridRow: row, gridColumn: column }}
              >
                {isCurrentMonth && (
                  <span className="timeline-position">
                    {currentPositionLabel}
                  </span>
                )}
                <span
                  className={`timeline-checkpoint${allComplete ? " is-complete" : ""}`}
                  aria-label={
                    allComplete ? "Checkpoint accompli" : "Checkpoint"
                  }
                >
                  {allComplete ? (
                    <CheckCircle2 size={20} />
                  ) : (
                    <MapPin size={20} />
                  )}
                </span>
                <h3>{month}</h3>
                <div
                  className={`timeline-goal-popover${openMonthIndex === index ? " is-open" : ""}`}
                >
                  <button
                    className="timeline-goal-count"
                    type="button"
                    aria-label={
                      monthGoals.length === 0
                        ? `Pas d'objectif en ${month}`
                        : `${completedMonthGoals} objectifs réalisés sur ${monthGoals.length} en ${month}`
                    }
                    aria-expanded={openMonthIndex === index}
                    aria-controls={`timeline-goals-${index}`}
                    onClick={() =>
                      setOpenMonthIndex((current) =>
                        current === index ? null : index,
                      )
                    }
                  >
                    {monthGoals.length === 0 ? (
                      <span>Pas d'objectif</span>
                    ) : (
                      <>
                        <strong>
                          {completedMonthGoals}/{monthGoals.length}
                        </strong>
                        <span>réalisés</span>
                      </>
                    )}
                  </button>
                  <div
                    className="timeline-goal-tooltip"
                    id={`timeline-goals-${index}`}
                    role="tooltip"
                  >
                    {monthGoals.length > 0 ? (
                      <ul className="timeline-goals">
                        {monthGoals.map((goal) => (
                          <li
                            className={`timeline-goal${isGoalComplete(goal) ? " is-complete" : ""}`}
                            key={goal.id}
                          >
                            <strong>{goal.title}</strong>
                            <span>
                              {isGoalComplete(goal) ? "Accompli" : "À réaliser"}
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="timeline-empty">Pas d'objectif prévu.</p>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
        <p className="treasure-map-note">
          <span aria-hidden="true">✧</span> Les objectifs sans date limite sont
          placés en décembre.
        </p>
      </section>
    </section>
  );
}
