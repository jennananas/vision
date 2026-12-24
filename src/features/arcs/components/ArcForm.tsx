import { useState, type FormEvent } from "react";
import { Plus, X } from "lucide-react";
import type { Arc, ArcMode, ArcObjective, ArcReward, ArcRule } from "../types/arc";
import { addDays, arcDuration, formatDate, todayKey } from "../services/arcDates";
import { createArcId, getRuleError, newObjectiveDraft, prepareObjective, prepareWeeklyRules, type ObjectiveDraft, type WeeklyRuleDraft } from "../services/arcUtils";
import { ArcObjectiveFields } from "./ArcObjectiveFields";
import { ArcRuleFields } from "./ArcRuleFields";

interface ArcFormProps {
  activeArc?: Arc;
  onCancel: () => void;
  onCreate: (arc: Arc, previousStatus: "archived" | "completed") => void;
}

interface RewardDraft {
  id: string;
  name: string;
  day: string;
}

export function ArcForm({ activeArc, onCancel, onCreate }: ArcFormProps) {
  const [name, setName] = useState("");
  const [startDate, setStartDate] = useState(todayKey);
  const [endDate, setEndDate] = useState(() => addDays(todayKey(), 29));
  const [mode, setMode] = useState<ArcMode>("soft");
  const [dailyRules, setDailyRules] = useState<ArcRule[]>([]);
  const [weeklyRules, setWeeklyRules] = useState<WeeklyRuleDraft[]>([]);
  const [why, setWhy] = useState("");
  const [finalReward, setFinalReward] = useState("");
  const [rewards, setRewards] = useState<RewardDraft[]>([]);
  const [objectives, setObjectives] = useState<ObjectiveDraft[]>([]);
  const [previousStatus, setPreviousStatus] = useState<"archived" | "completed">("archived");
  const [error, setError] = useState("");
  const duration = arcDuration(startDate, endDate);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) {
      setError("Donne un nom à ton arc.");
      return;
    }
    if (!Number.isFinite(duration) || duration < 1 || duration > 3660) {
      setError("Choisis des dates valides pour un arc de 1 à 3 660 jours.");
      return;
    }
    const ruleError = getRuleError(dailyRules, weeklyRules);
    if (ruleError) {
      setError(ruleError);
      return;
    }
    if (
      rewards.some((reward) =>
        !reward.name.trim() ||
        !Number.isInteger(Number(reward.day)) ||
        Number(reward.day) < 1 ||
        Number(reward.day) > duration,
      )
    ) {
      setError(`Chaque récompense doit avoir un nom et un jour entre 1 et ${duration}.`);
      return;
    }
    const savedObjectives: ArcObjective[] = [];
    for (const draft of objectives) {
      const result = prepareObjective(draft);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      savedObjectives.push(result.value);
    }

    const savedRewards: ArcReward[] = rewards.map((reward) => ({
      id: reward.id,
      name: reward.name.trim(),
      day: Number(reward.day),
    }));
    if (finalReward.trim()) {
      savedRewards.push({ id: createArcId(), name: finalReward.trim(), day: duration });
    }
    onCreate({
      id: createArcId(),
      name: name.trim(),
      startDate,
      endDate,
      why: why.trim(),
      mode,
      dailyRules: dailyRules.map((rule) => ({ ...rule, name: rule.name.trim() })),
      weeklyRules: prepareWeeklyRules(weeklyRules),
      rewards: savedRewards,
      objectives: savedObjectives,
      dailyChecks: {},
      weeklyChecks: {},
      status: "active",
    }, previousStatus);
  }

  return (
    <div className="arc-page">
      <button type="button" className="arc-back" onClick={onCancel}>‹ &nbsp; Retour à mon arc</button>
      <header className="arc-page-heading">
        <h1>Nouvel arc</h1>
        <p>Un défi, une date de début, une date de fin et des règles claires. Un pas après l’autre.</p>
      </header>
      <form className="arc-form-layout" onSubmit={submit} onKeyDown={(event) => {
        if (event.key === "Enter" && event.target instanceof HTMLInputElement && !event.nativeEvent.isComposing) {
          event.preventDefault();
        }
      }}>
        <div className="arc-form-main">
          <section className="arc-panel">
            <h2><span className="arc-number">1</span> Le défi</h2>
            <label>Nom de l’arc
              <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Ex. Summer Reset" maxLength={70} />
            </label>
          </section>
          <section className="arc-panel">
            <h2><span className="arc-number arc-number--blue">2</span> Les dates</h2>
            <div className="arc-pills" aria-label="Durée">
              {[21, 30, 50, 75, 100].map((days) => (
                <button type="button" key={days} disabled={!startDate} className={duration === days ? "is-selected" : ""} onClick={() => setEndDate(addDays(startDate, days - 1))}>{days} jours</button>
              ))}
            </div>
            <div className="arc-date-fields">
              <label>Début<input type="date" required value={startDate} onChange={(event) => setStartDate(event.target.value)} /></label>
              <label>Fin<input type="date" required min={startDate} value={endDate} onChange={(event) => setEndDate(event.target.value)} /></label>
            </div>
            {Number.isFinite(duration) && duration > 0 && <p className="arc-date-summary">{duration} jours · du {formatDate(startDate)} au {formatDate(endDate)}</p>}
            <fieldset className="arc-mode-options">
              <legend>Si je rate un jour</legend>
              <div>
                <label className={mode === "soft" ? "is-selected" : ""}>
                  <input type="radio" name="arcMode" value="soft" checked={mode === "soft"} onChange={() => setMode("soft")} />
                  <span><strong>Soft · Souple</strong><small>Un jour raté met ta série en pause sans effacer tes progrès.</small></span>
                </label>
                <label className={mode === "hard" ? "is-selected" : ""}>
                  <input type="radio" name="arcMode" value="hard" checked={mode === "hard"} onChange={() => setMode("hard")} />
                  <span><strong>Hard · Strict</strong><small>Un jour raté te propose de recommencer au jour 1.</small></span>
                </label>
              </div>
            </fieldset>
          </section>
          <section className="arc-panel">
            <h2><span className="arc-number arc-number--sage">3</span> Les règles</h2>
            <p className="arc-muted">À cocher au fil de l’arc. Un jour est raté si une règle quotidienne reste incomplète le lendemain.</p>
            <ArcRuleFields dailyRules={dailyRules} setDailyRules={setDailyRules} weeklyRules={weeklyRules} setWeeklyRules={setWeeklyRules} />
          </section>
          <section className="arc-panel">
            <h2><span className="arc-number arc-number--cream">4</span> Ton moteur</h2>
            <label>Mon pourquoi
              <textarea rows={3} value={why} onChange={(event) => setWhy(event.target.value)} placeholder="Pourquoi cet arc compte pour toi ?" />
            </label>
            <label>Récompense au dernier jour
              <input value={finalReward} onChange={(event) => setFinalReward(event.target.value)} placeholder="Ex. Une journée au spa" />
            </label>
            {rewards.map((reward, index) => (
              <div className="arc-reward-row" key={reward.id}>
                <label>Récompense {index + 1}
                  <input value={reward.name} onChange={(event) => setRewards((current) => current.map((item) => item.id === reward.id ? { ...item, name: event.target.value } : item))} placeholder="Nom de la récompense" />
                </label>
                <label>Jour
                  <input type="number" min="1" max={duration > 0 ? duration : undefined} value={reward.day} onChange={(event) => setRewards((current) => current.map((item) => item.id === reward.id ? { ...item, day: event.target.value } : item))} />
                </label>
                <button type="button" className="arc-remove" aria-label={`Retirer la récompense ${index + 1}`} onClick={() => setRewards((current) => current.filter((item) => item.id !== reward.id))}><X size={15} /></button>
              </div>
            ))}
            <button type="button" className="arc-add" onClick={() => setRewards((current) => [...current, { id: createArcId(), name: "", day: "" }])}><Plus size={14} /> Ajouter une récompense</button>
          </section>
          <section className="arc-panel">
            <h2><span className="arc-number">5</span> Objectifs à atteindre</h2>
            <p className="arc-muted">Choisis un objectif chiffré ou à accomplir, puis suis tes progrès pendant l’arc.</p>
            {objectives.map((objective, index) => (
              <ArcObjectiveFields
                key={objective.id}
                objective={objective}
                index={index}
                onChange={(updated) => setObjectives((current) => current.map((item) => item.id === objective.id ? updated : item))}
                onRemove={() => setObjectives((current) => current.filter((item) => item.id !== objective.id))}
              />
            ))}
            <button type="button" className="arc-add" onClick={() => {
              const objective = newObjectiveDraft();
              setObjectives((current) => [...current, objective]);
            }}><Plus size={14} /> Ajouter un objectif</button>
          </section>
          {activeArc && (
            <section className="arc-panel">
              <h2><span className="arc-number arc-number--blue">6</span> Et mon arc en cours ?</h2>
              <p>Un seul arc peut être actif à la fois : <strong>{activeArc.name}</strong>.</p>
              <div className="arc-radio-options">
                <label><input type="radio" name="previousStatus" checked={previousStatus === "archived"} onChange={() => setPreviousStatus("archived")} /> L’archiver</label>
                <label><input type="radio" name="previousStatus" checked={previousStatus === "completed"} onChange={() => setPreviousStatus("completed")} /> Le marquer comme terminé</label>
              </div>
            </section>
          )}
        </div>
        <aside className="arc-form-aside">
          <div className="arc-preview">
            <span className="arc-badge">Aperçu de ton arc</span>
            <h2>{name.trim() || "Ton prochain arc"}</h2>
            <p>{Number.isFinite(duration) && duration > 0 ? `${duration} jours` : "Choisis tes dates"}</p>
            <div className="arc-preview-stats">
              <span><strong>{dailyRules.length}</strong> règles / jour</span>
              <span><strong>{weeklyRules.length}</strong> règles / semaine</span>
              <span><strong>{objectives.length}</strong> objectifs</span>
            </div>
            <p className="arc-preview-mode">Mode : {mode === "soft" ? "Soft" : "Hard"}</p>
            {error && <p className="arc-form-error" role="alert">{error}</p>}
            <button className="arc-primary arc-primary--pink" type="submit">✦ &nbsp; Lancer l’arc</button>
            <button className="arc-preview-cancel" type="button" onClick={onCancel}>Annuler</button>
          </div>
          {why && <div className="arc-why"><small>Mon pourquoi</small><p>{why}</p></div>}
        </aside>
      </form>
    </div>
  );
}
