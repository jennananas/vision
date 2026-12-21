import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  CheckCircle2,
  Flower2,
  Heart,
  LockKeyhole,
  Sparkles,
  Target,
} from "lucide-react";
import type { Goal } from "../../goals/types/goal";
import type { Victory } from "../../victories/types/victory";

const bilanUnlocksAt = new Date(2027, 11, 1).getTime();

interface BilanPageProps {
  goals: Goal[];
  victories: Victory[];
}

function getCountdown(milliseconds: number) {
  const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000));
  return {
    days: Math.floor(totalSeconds / 86_400),
    hours: Math.floor((totalSeconds % 86_400) / 3_600),
    minutes: Math.floor((totalSeconds % 3_600) / 60),
    seconds: totalSeconds % 60,
  };
}

export function BilanPage({ goals, victories }: BilanPageProps) {
  const [now, setNow] = useState(() => Date.now());
  const countdown = useMemo(
    () => getCountdown(bilanUnlocksAt - now),
    [now],
  );
  const locked = now < bilanUnlocksAt;

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const completedGoals = goals.filter(
    (goal) =>
      goal.steps.length > 0 && goal.steps.every((step) => step.completed),
  ).length;
  const totalSteps = goals.reduce((sum, goal) => sum + goal.steps.length, 0);
  const completedSteps = goals.reduce(
    (sum, goal) =>
      sum + goal.steps.filter((step) => step.completed).length,
    0,
  );
  const yearVictories = victories.filter(
    (victory) => new Date(victory.createdAt).getFullYear() === 2027,
  ).length;
  const progress =
    totalSteps === 0 ? 0 : Math.round((completedSteps / totalSteps) * 100);

  const stats = [
    {
      label: "Objectifs accomplis",
      value: `${completedGoals} / ${goals.length}`,
      icon: Target,
      color: "rose",
    },
    {
      label: "Victoires célébrées",
      value: yearVictories,
      icon: Flower2,
      color: "sage",
    },
    {
      label: "Progression des étapes",
      value: `${progress}%`,
      icon: CheckCircle2,
      color: "blue",
    },
    {
      label: "Souvenirs de l’année",
      value: "À venir",
      icon: Heart,
      color: "gold",
    },
  ];

  return (
    <section className="bilan-page" aria-labelledby="bilan-title">
      <header className="bilan-heading">
        <p className="section-kicker">SE SOUVENIR · CÉLÉBRER · GRANDIR</p>
        <h1 id="bilan-title">Bilan de ton année 2027</h1>
        <p>Une année de rêves, de petits pas et de belles victoires.</p>
      </header>

      <div className="bilan-stage">
        <div
          className={`bilan-report${locked ? " bilan-report--blurred" : ""}`}
          aria-hidden={locked}
        >
          <div className="bilan-report-heading">
            <span className="bilan-report-flower" aria-hidden="true">✿</span>
            <div>
              <p className="section-kicker">TON ANNÉE EN FLEUR</p>
              <h2>Tout ce que tu as fait grandir</h2>
            </div>
          </div>

          <div className="bilan-stat-grid">
            {stats.map(({ label, value, icon: Icon, color }) => (
              <article className="bilan-stat-card" key={label}>
                <span className={`bilan-stat-icon bilan-stat-icon--${color}`}>
                  <Icon size={21} />
                </span>
                <strong>{value}</strong>
                <span>{label}</span>
              </article>
            ))}
          </div>

          <section className="bilan-memory">
            <div className="bilan-memory-icon"><CalendarDays size={20} /></div>
            <div>
              <h3>Tes souvenirs marquants</h3>
              <p>
                Les moments précieux de 2027 trouveront leur place dans ce
                récapitulatif.
              </p>
            </div>
            <Sparkles className="bilan-memory-sparkle" size={19} />
          </section>
        </div>

        {locked && (
          <div className="bilan-lock-card" role="status">
            <span className="bilan-lock-icon"><LockKeyhole size={21} /></span>
            <p className="section-kicker">UN PETIT PEU DE PATIENCE</p>
            <h2>Ton année mérite son moment.</h2>
            <p className="bilan-lock-copy">
              Ton bilan 2027 se dévoilera le 1er décembre 2027.
            </p>
            <div
              className="bilan-countdown"
              aria-label={`${countdown.days} jours, ${countdown.hours} heures, ${countdown.minutes} minutes et ${countdown.seconds} secondes restantes`}
            >
              {[
                { label: "jours", value: countdown.days },
                { label: "heures", value: countdown.hours },
                { label: "minutes", value: countdown.minutes },
                { label: "secondes", value: countdown.seconds },
              ].map(({ label, value }) => (
                <div className="bilan-countdown-unit" key={label}>
                  <strong>{String(value).padStart(2, "0")}</strong>
                  <span>{label}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
