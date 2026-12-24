import { useEffect, useState, type Dispatch, type FormEvent, type SetStateAction } from "react";
import { Archive, Check, Gift, Minus, Pencil, Plus, RotateCcw, Sparkles } from "lucide-react";
import { useUserDocument } from "../../../hooks/useUserDocument";
import type { Arc, ArcNumericObjective, ArcObjective, ArcReward, ArcRule, ArcWeeklyRule } from "../types/arc";
import { addDays, arcDuration, daysBetween, formatDate, selectedArcDate, todayKey, weekKey } from "../services/arcDates";
import { createArcId, getArcStats, getWeeklyCount, hasMissedDay, newObjectiveDraft, prepareObjective, replaceArcRules, restartArc } from "../services/arcUtils";
import { ArcForm } from "./ArcForm";
import { ArcMascot } from "./ArcMascot";
import { ArcObjectiveFields } from "./ArcObjectiveFields";
import { ArcRulesEditor } from "./ArcRulesEditor";
import "./arcs.css";

const EMPTY_ARCS: Arc[] = [];

function useToday() {
  const [today, setToday] = useState(todayKey);
  useEffect(() => {
    let timer: number;
    function refresh() {
      window.clearTimeout(timer);
      setToday(todayKey());
      const now = new Date();
      const nextDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      timer = window.setTimeout(refresh, nextDay.getTime() - now.getTime() + 50);
    }
    refresh();
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  return today;
}

interface ArcWorkspaceProps {
  arcs: Arc[];
  setArcs: Dispatch<SetStateAction<Arc[]>>;
}

function EditArcDetails({ arc, onSave, onCancel }: {
  arc: Arc;
  onSave: (name: string, startDate: string, endDate: string) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(arc.name);
  const [startDate, setStartDate] = useState(arc.startDate);
  const [endDate, setEndDate] = useState(arc.endDate);
  const [error, setError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const duration = arcDuration(startDate, endDate);
    if (!name.trim() || !Number.isFinite(duration) || duration < 1 || duration > 3660) {
      setError("Indique un nom et des dates valides pour un arc de 1 à 3 660 jours.");
    } else if (arc.rewards.some((reward) => reward.day > duration)) {
      setError("La nouvelle durée doit inclure tous les jours de récompense.");
    } else {
      onSave(name.trim(), startDate, endDate);
    }
  }

  return (
    <form className="arc-edit-details" onSubmit={submit}>
      <label>Nom de l’arc<input autoFocus maxLength={70} value={name} onChange={(event) => setName(event.target.value)} /></label>
      <div className="arc-date-fields">
        <label>Début<input type="date" required value={startDate} onChange={(event) => setStartDate(event.target.value)} /></label>
        <label>Fin<input type="date" required min={startDate} value={endDate} onChange={(event) => setEndDate(event.target.value)} /></label>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="arc-actions"><button type="submit" className="arc-primary arc-primary--pink">Enregistrer</button><button type="button" className="arc-light-button" onClick={onCancel}>Annuler</button></div>
    </form>
  );
}

function NumericObjectiveProgress({ objective, readOnly, onChange }: { objective: ArcNumericObjective; readOnly: boolean; onChange: (value: number) => void }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(String(objective.current));
  const [error, setError] = useState("");
  const percent = Math.min(100, Math.round((objective.current / objective.target) * 100));

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = Number(value);
    if (!value.trim() || !Number.isFinite(next) || next < 0) {
      setError("Indique une valeur supérieure ou égale à zéro.");
      return;
    }
    onChange(next);
    setError("");
    setEditing(false);
  }

  return (
    <div className="arc-objective">
      <div className="arc-objective-heading">
        <strong>{objective.name}</strong>
        <span>{objective.current} / {objective.target}{objective.unit ? ` ${objective.unit}` : ""} · {percent} %</span>
      </div>
      <div className="arc-progress" role="progressbar" aria-label={`Progression : ${objective.name}`} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${percent}%` }} /></div>
      {editing ? (
        <form className="arc-progress-form" onSubmit={save}>
          <label>Valeur actuelle pour {objective.name}<input type="number" step="any" min="0" autoFocus value={value} onChange={(event) => setValue(event.target.value)} /></label>
          <button type="submit" className="arc-small-button">Enregistrer</button>
          <button type="button" className="arc-small-button" onClick={() => { setValue(String(objective.current)); setError(""); setEditing(false); }}>Annuler</button>
          {error && <p role="alert">{error}</p>}
        </form>
      ) : !readOnly && (
        <button type="button" className="arc-text-button" onClick={() => setEditing(true)}><Pencil size={13} /> Mettre à jour la progression</button>
      )}
    </div>
  );
}

function ObjectiveProgress({ objective, readOnly, onChange }: { objective: ArcObjective; readOnly: boolean; onChange: (value: ArcObjective) => void }) {
  if (objective.type !== "boolean") {
    return <NumericObjectiveProgress objective={objective} readOnly={readOnly} onChange={(current) => onChange({ ...objective, current })} />;
  }
  return (
    <div className="arc-objective">
      <label className={`arc-check${objective.completed ? " is-checked" : ""}`}>
        <input type="checkbox" checked={objective.completed} disabled={readOnly} onChange={(event) => onChange({ ...objective, completed: event.target.checked })} />
        <span>{objective.name}</span>
        <small>{objective.completed ? "Accompli" : "À accomplir"}</small>
      </label>
    </div>
  );
}

function ObjectiveForm({ onAdd, onCancel }: { onAdd: (objective: ArcObjective) => void; onCancel: () => void }) {
  const [draft, setDraft] = useState(newObjectiveDraft);
  const [error, setError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = prepareObjective(draft);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onAdd(result.value);
  }

  return (
    <form className="arc-objective-form" onSubmit={submit}>
      <h3>Nouvel objectif</h3>
      <ArcObjectiveFields objective={draft} autoFocus onChange={setDraft} />
      {error && <p role="alert">{error}</p>}
      <div className="arc-actions">
        <button type="submit" className="arc-small-button">Ajouter</button>
        <button type="button" className="arc-small-button" onClick={onCancel}>Annuler</button>
      </div>
    </form>
  );
}

function RewardForm({ duration, onAdd, onCancel }: { duration: number; onAdd: (reward: ArcReward) => void; onCancel: () => void }) {
  const [name, setName] = useState("");
  const [day, setDay] = useState(String(duration));
  const [error, setError] = useState("");
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const dayNumber = Number(day);
    if (!name.trim() || !Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > duration) {
      setError(`Indique un nom et un jour entre 1 et ${duration}.`);
      return;
    }
    onAdd({ id: createArcId(), name: name.trim(), day: dayNumber });
  }
  return (
    <form className="arc-reward-form" onSubmit={submit}>
      <label>Nom de la récompense<input autoFocus value={name} onChange={(event) => setName(event.target.value)} /></label>
      <label>Jour de la récompense<input type="number" min="1" max={duration} value={day} onChange={(event) => setDay(event.target.value)} /></label>
      {error && <p role="alert">{error}</p>}
      <div className="arc-actions"><button className="arc-small-button" type="submit">Ajouter</button><button className="arc-small-button" type="button" onClick={onCancel}>Annuler</button></div>
    </form>
  );
}

function RuleChecklist({ title, subtitle, rules, checked, disabled, onToggle }: {
  title: string;
  subtitle: string;
  rules: ArcRule[];
  checked: string[];
  disabled: boolean;
  onToggle: (id: string, checked: boolean) => void;
}) {
  return (
    <section className="arc-panel">
      <div className="arc-section-heading"><h2>{title}</h2><small>{subtitle}</small></div>
      {rules.length ? (
        <div className="arc-check-list">
          {rules.map((rule) => (
            <label className={`arc-check${checked.includes(rule.id) ? " is-checked" : ""}`} key={rule.id}>
              <input type="checkbox" checked={checked.includes(rule.id)} disabled={disabled} onChange={(event) => onToggle(rule.id, event.currentTarget.checked)} />
              <span>{rule.name}</span>
            </label>
          ))}
        </div>
      ) : <p className="arc-muted">Aucune règle pour le moment.</p>}
    </section>
  );
}

function WeeklyRuleRow({ rule, count, disabled, readOnly, onCountChange, onFrequencyChange }: {
  rule: ArcWeeklyRule;
  count: number;
  disabled: boolean;
  readOnly: boolean;
  onCountChange: (change: (current: number) => number) => void;
  onFrequencyChange: (frequency: number) => void;
}) {
  const frequency = rule.frequency ?? 1;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(frequency));
  const [error, setError] = useState("");

  function saveFrequency(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = Number(draft);
    if (!Number.isSafeInteger(value) || value < 1) {
      setError("Indique un nombre entier d’au moins 1.");
      return;
    }
    onFrequencyChange(value);
    setError("");
    setEditing(false);
  }

  return (
    <div className={`arc-weekly-rule${count >= frequency ? " is-checked" : ""}`}>
      {frequency === 1 ? (
        <label className="arc-weekly-checkbox">
          <input type="checkbox" checked={count >= 1} disabled={disabled} onChange={(event) => {
            const checked = event.currentTarget.checked;
            onCountChange(() => checked ? 1 : 0);
          }} />
          <span>{rule.name}</span>
        </label>
      ) : (
        <>
          <strong>{rule.name}</strong>
          <div className="arc-weekly-counter">
            <button type="button" className="arc-counter-button" disabled={disabled || count === 0} aria-label={`Retirer une occurrence : ${rule.name}`} onClick={() => onCountChange((current) => Math.max(0, current - 1))}><Minus size={14} /></button>
            <span aria-live="polite">{count} / {frequency}</span>
            <button type="button" className="arc-counter-button" disabled={disabled || count >= Number.MAX_SAFE_INTEGER} aria-label={`Ajouter une occurrence : ${rule.name}`} onClick={() => onCountChange((current) => current + 1)}><Plus size={14} /></button>
          </div>
        </>
      )}
      {!editing && <small>{frequency} fois par semaine</small>}
      {!readOnly && !editing && <button type="button" className="arc-text-button" aria-label={`Modifier la fréquence : ${rule.name}`} onClick={() => { setDraft(String(frequency)); setEditing(true); }}><Pencil size={13} /> Modifier</button>}
      {editing && (
        <form className="arc-frequency-form" onSubmit={saveFrequency}>
          <label>Fois par semaine pour {rule.name}<input type="number" min="1" step="1" required autoFocus value={draft} onChange={(event) => setDraft(event.target.value)} /></label>
          <button type="submit" className="arc-small-button">Enregistrer</button>
          <button type="button" className="arc-small-button" onClick={() => { setError(""); setEditing(false); }}>Annuler</button>
          <small>La fréquence s’applique à toutes les semaines de cet arc.</small>
          {error && <p role="alert">{error}</p>}
        </form>
      )}
    </div>
  );
}

function ActiveArc({ arc, update, onRestart }: { arc: Arc; update: (updater: (current: Arc) => Arc) => void; onRestart?: () => void }) {
  const readOnly = arc.status !== "active";
  const liveToday = useToday();
  const today = readOnly && arc.closedOn ? arc.closedOn : liveToday;
  const stats = getArcStats(arc, today);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [editingRules, setEditingRules] = useState(false);
  const [addingReward, setAddingReward] = useState(false);
  const [addingObjective, setAddingObjective] = useState(false);
  const [confirmingRestart, setConfirmingRestart] = useState(false);
  const selected = selectedArcDate(arc.startDate, arc.endDate, today, selectedDate);
  const week = weekKey(selected);
  const selectedDay = daysBetween(arc.startDate, selected) + 1;
  const disabled = readOnly || selected > today;

  function setDailyRule(id: string, checked: boolean) {
    update((current) => {
      const key = selectedArcDate(current.startDate, current.endDate, todayKey(), selectedDate);
      const checks = current.dailyChecks;
      const existing = checks[key] ?? [];
      return {
        ...current,
        dailyChecks: {
          ...checks,
          [key]: checked
            ? existing.includes(id) ? existing : [...existing, id]
            : existing.filter((item) => item !== id),
        },
      };
    });
  }

  function updateWeeklyCount(rule: ArcWeeklyRule, change: (count: number) => number) {
    update((current) => {
      const targetWeek = weekKey(selectedArcDate(current.startDate, current.endDate, todayKey(), selectedDate));
      return {
        ...current,
        weeklyCounts: {
          ...current.weeklyCounts,
          [targetWeek]: {
            ...current.weeklyCounts?.[targetWeek],
            [rule.id]: change(getWeeklyCount(current, targetWeek, rule)),
          },
        },
      };
    });
  }

  return (
    <>
      <section className="arc-hero">
        <div className="arc-hero-top"><span className="arc-badge">{arc.status === "active" ? "Arc en cours" : arc.status === "completed" ? "Arc terminé" : "Arc archivé"}</span>{!readOnly && <button type="button" className="arc-hero-action" onClick={() => update((current) => ({ ...current, status: "archived", closedOn: today }))}><Archive size={14} /> Archiver cet arc</button>}</div>
        {editing ? (
          <EditArcDetails arc={arc} onCancel={() => setEditing(false)} onSave={(name, startDate, endDate) => { update((current) => ({ ...current, name, startDate, endDate })); setEditing(false); }} />
        ) : (
          <button type="button" className="arc-hero-edit" disabled={readOnly} onClick={() => setEditing(true)} aria-label={readOnly ? arc.name : "Modifier le nom et les dates de l’arc"}>
            <span>{arc.name} {!readOnly && <Pencil size={17} />}</span>
            <small>{arc.dailyRules.length} règles chaque jour · {arc.weeklyRules.length} règles chaque semaine · {formatDate(arc.startDate)} → {formatDate(arc.endDate)}{arc.mode && ` · Mode ${arc.mode === "soft" ? "Soft" : "Hard"}`}</small>
          </button>
        )}
        <div className="arc-hero-progress"><strong>{stats.elapsed ? `Jour ${stats.elapsed} sur ${stats.duration}` : `Début le ${formatDate(arc.startDate)}`}</strong><small>{stats.elapsed ? `${stats.duration - stats.elapsed} jours restants` : `${stats.duration} jours`}</small></div>
        <div className="arc-progress arc-progress--hero" role="progressbar" aria-label="Avancement de l’arc" aria-valuenow={stats.elapsed} aria-valuemin={0} aria-valuemax={stats.duration}><span style={{ width: `${(stats.elapsed / stats.duration) * 100}%` }} /></div>
      </section>
      <div className="arc-stat-grid">
        <div><small>Jours parfaits</small><strong>{stats.perfectDays} <em>/ {stats.elapsed}</em></strong><span>toutes les règles cochées</span></div>
        <div><small>Série en cours</small><strong>{stats.streak} <em>{arc.mode === "soft" ? "j validés" : "j d’affilée"}</em></strong><span>{arc.mode === "soft" ? "jours parfaits cumulés" : "jours parfaits consécutifs"}</span></div>
        <div><small>Taux de réussite</small><strong>{stats.possible ? stats.successRate : "—"}<em>{stats.possible ? " %" : ""}</em></strong><span>{stats.checked} cases sur {stats.possible}</span></div>
        <div><small>Semaines réussies</small><strong>{arc.weeklyRules.length ? stats.successfulWeeks : "—"} <em>{arc.weeklyRules.length ? `/ ${stats.weeks}` : ""}</em></strong><span>règles hebdo tenues</span></div>
      </div>
      <div className="arc-overview-grid">
        <div className="arc-overview-main">
          {!readOnly && arc.mode === "hard" && onRestart && hasMissedDay(arc, today) && (
            <section className="arc-panel arc-restart">
              <h2>Un jour est resté incomplet</h2>
              <p>En mode Hard, tu peux recommencer au jour 1 quand tu le souhaites.</p>
              {confirmingRestart ? (
                <>
                  <p>L’arc actuel sera archivé. Le nouvel arc commencera aujourd’hui avec la même durée et les mêmes règles et récompenses ; les cases et la progression des objectifs repartiront à zéro.</p>
                  <div className="arc-actions">
                    <button type="button" className="arc-small-button" onClick={onRestart}>Confirmer le redémarrage</button>
                    <button type="button" className="arc-small-button" onClick={() => setConfirmingRestart(false)}>Annuler</button>
                  </div>
                </>
              ) : <button type="button" className="arc-small-button" onClick={() => setConfirmingRestart(true)}>Recommencer l’arc</button>}
            </section>
          )}
          {!readOnly && (editingRules ? (
            <ArcRulesEditor arc={arc} onCancel={() => setEditingRules(false)} onSave={(daily, weekly) => {
              update((current) => replaceArcRules(current, daily, weekly));
              setEditingRules(false);
            }} />
          ) : <button type="button" className="arc-add" onClick={() => setEditingRules(true)}><Pencil size={14} /> Modifier les règles</button>)}
          {disabled && !readOnly && <p className="arc-muted">Les règles pourront être cochées à partir de cette date.</p>}
          <RuleChecklist title={`${selected === today ? "Aujourd’hui" : "Jour sélectionné"} · jour ${selectedDay}`} subtitle={formatDate(selected)} rules={arc.dailyRules} checked={arc.dailyChecks[selected] ?? []} disabled={disabled} onToggle={setDailyRule} />
          <section className="arc-panel">
            <div className="arc-section-heading"><h2>Cette semaine</h2><small>du {formatDate(week)} au {formatDate(addDays(week, 6))}</small></div>
            {arc.weeklyRules.length ? (
              <div className="arc-check-list">
                {arc.weeklyRules.map((rule) => (
                  <WeeklyRuleRow
                    key={rule.id}
                    rule={rule}
                    count={getWeeklyCount(arc, week, rule)}
                    disabled={disabled}
                    readOnly={readOnly}
                    onCountChange={(change) => updateWeeklyCount(rule, change)}
                    onFrequencyChange={(frequency) => update((current) => ({ ...current, weeklyRules: current.weeklyRules.map((item) => item.id === rule.id ? { ...item, frequency } : item) }))}
                  />
                ))}
              </div>
            ) : <p className="arc-muted">Aucune règle pour le moment.</p>}
          </section>
          <section className="arc-panel">
            <div className="arc-section-heading arc-days-heading">
              <h2>Les {stats.duration} jours</h2>
              <div className="arc-days-legend"><span><i className="is-perfect" /> Parfait</span><span><i className="is-partial" /> Partiel</span><span><i className="is-missed" /> Non rempli</span><span><i className="is-future" /> À venir</span></div>
            </div>
            <div className="arc-days">
              {Array.from({ length: stats.duration }, (_, index) => {
                const date = addDays(arc.startDate, index);
                const count = arc.dailyRules.filter((rule) => arc.dailyChecks[date]?.includes(rule.id)).length;
                const state = date > today ? "future" : count && count === arc.dailyRules.length ? "perfect" : count ? "partial" : "missed";
                return <button type="button" key={date} className={`arc-day is-${state}${date === selected ? " is-selected" : ""}`} aria-label={`Jour ${index + 1}, ${formatDate(date)}${date > today ? ", à venir" : ""}`} aria-pressed={date === selected} onClick={() => setSelectedDate(date)}>{state === "perfect" ? <Check size={14} aria-hidden="true" /> : index + 1}</button>;
              })}
            </div>
            <p className="arc-muted arc-days-help">Choisis un jour pour le consulter.</p>
          </section>
          <section className="arc-panel">
            <div className="arc-section-heading"><h2>Objectifs à atteindre</h2><Sparkles size={17} /></div>
            {arc.objectives.length ? arc.objectives.map((objective) => (
              <ObjectiveProgress key={objective.id} objective={objective} readOnly={readOnly} onChange={(value) => update((current) => ({ ...current, objectives: current.objectives.map((item) => item.id === objective.id ? value : item) }))} />
            )) : <p className="arc-muted">Aucun objectif pour cet arc.</p>}
            {!readOnly && (addingObjective ? (
              <ObjectiveForm onCancel={() => setAddingObjective(false)} onAdd={(objective) => {
                update((current) => ({ ...current, objectives: [...current.objectives, objective] }));
                setAddingObjective(false);
              }} />
            ) : <button type="button" className="arc-add arc-add-objective" onClick={() => setAddingObjective(true)}><Plus size={14} /> Ajouter un objectif</button>)}
          </section>
        </div>
        <aside className="arc-overview-aside">
          <ArcMascot arc={arc} checked={stats.checked} />
          {arc.why && <div className="arc-why"><small>Mon pourquoi</small><p>{arc.why}</p></div>}
          <section className="arc-panel arc-rewards">
            <div className="arc-section-heading"><h2><Gift size={18} /> Récompenses</h2></div>
            {arc.rewards.length ? [...arc.rewards].sort((a, b) => a.day - b.day).map((reward) => (
              <div className="arc-reward" key={reward.id}><span className="arc-gift"><Gift size={15} /></span><span><small>Jour {reward.day} · {formatDate(addDays(arc.startDate, reward.day - 1))}</small><strong>{reward.name}</strong></span></div>
            )) : <p className="arc-muted">Prévois une récompense pour célébrer tes progrès.</p>}
            {!readOnly && (addingReward ? <RewardForm duration={stats.duration} onCancel={() => setAddingReward(false)} onAdd={(reward) => { update((current) => ({ ...current, rewards: [...current.rewards, reward] })); setAddingReward(false); }} /> : <button type="button" className="arc-add" onClick={() => setAddingReward(true)}><Plus size={14} /> Ajouter une récompense</button>)}
          </section>
          {!readOnly && <button type="button" className="arc-light-button" onClick={() => update((current) => ({ ...current, status: "completed", closedOn: today }))}>Marquer l’arc comme terminé</button>}
        </aside>
      </div>
    </>
  );
}

export function ArcWorkspace({ arcs, setArcs }: ArcWorkspaceProps) {
  const [creating, setCreating] = useState(false);
  const [viewingArcId, setViewingArcId] = useState<string | null>(null);
  const activeArc = arcs.find((arc) => arc.status === "active");
  const previousArcs = arcs.filter((arc) => arc.status !== "active");
  const viewingArc = previousArcs.find((arc) => arc.id === viewingArcId);
  function updateArc(id: string, updater: (arc: Arc) => Arc) {
    setArcs((current) => current.map((arc) => arc.id === id ? updater(arc) : arc));
  }
  if (creating) {
    return <ArcForm activeArc={activeArc} onCancel={() => setCreating(false)} onCreate={(arc, previousStatus) => {
      setArcs((current) => [arc, ...current.map((item) => item.status === "active" ? { ...item, status: previousStatus, closedOn: todayKey() } : item)]);
      setCreating(false);
    }} />;
  }
  if (viewingArc) {
    return <div className="arc-page"><button type="button" className="arc-back" onClick={() => setViewingArcId(null)}>‹ &nbsp; Retour à mes arcs</button><div className="arc-history-view"><ActiveArc key={viewingArc.id} arc={viewingArc} update={(updater) => updateArc(viewingArc.id, updater)} /></div></div>;
  }
  return (
    <div className="arc-page">
      <header className="arc-page-heading arc-overview-heading">
        <div><h1>Mon arc</h1><p>Un défi avec un début et une fin. Coche tes règles, un jour après l’autre, et regarde tes progrès fleurir.</p></div>
        <button type="button" className="arc-primary" onClick={() => setCreating(true)}><Plus size={16} /> Nouvel arc</button>
      </header>
      {activeArc ? <ActiveArc key={activeArc.id} arc={activeArc} update={(updater) => updateArc(activeArc.id, updater)} onRestart={() => {
        const today = todayKey();
        const id = createArcId();
        setArcs((current) => current.flatMap((item) => {
          if (item.id !== activeArc.id || item.status !== "active") return [item];
          const { previous, next } = restartArc(item, today, id);
          return [next, previous];
        }));
      }} /> : (
        <section className="arc-empty arc-panel"><span>✿</span><h2>Prête pour un nouvel arc ?</h2><p>Choisis un défi et avance à ton rythme, un jour à la fois.</p><button className="arc-primary" type="button" onClick={() => setCreating(true)}><Plus size={16} /> Créer mon premier arc</button></section>
      )}
      {previousArcs.length > 0 && (
        <section className="arc-history"><h2>Mes arcs précédents</h2><p className="arc-muted">Retrouve tes arcs terminés et archivés.</p><div className="arc-history-grid">
          {previousArcs.map((arc) => {
            const stats = getArcStats(arc, todayKey());
            return <article className="arc-panel arc-history-card" key={arc.id}><div className="arc-section-heading"><h3>{arc.name}</h3><span className={`arc-history-status is-${arc.status}`}>{arc.status === "completed" ? "Terminé" : "Archivé"}</span></div><p>{formatDate(arc.startDate)} → {formatDate(arc.endDate)} · {stats.duration} jours</p><div className="arc-history-stats"><span><strong>{stats.possible ? `${stats.successRate} %` : "—"}</strong> réussite</span><span><strong>{stats.perfectDays}</strong> jours parfaits</span></div><div className="arc-actions"><button type="button" className="arc-small-button" onClick={() => setViewingArcId(arc.id)}>Revoir</button><button type="button" className="arc-small-button" disabled={Boolean(activeArc)} title={activeArc ? "Archive ou termine ton arc en cours pour restaurer celui-ci." : undefined} onClick={() => updateArc(arc.id, (current) => ({ ...current, status: "active", closedOn: undefined }))}><RotateCcw size={13} /> Restaurer</button></div></article>;
          })}
        </div></section>
      )}
    </div>
  );
}

export function ArcsPage({ userId }: { userId: string }) {
  const { data: arcs, setData: setArcs, error, isLoading } = useUserDocument<Arc[]>(userId, "arcs", EMPTY_ARCS);
  return (
    <>
      {error && <p className="storage-error" role="alert">{error}</p>}
      {isLoading ? <p role="status">Chargement de tes arcs…</p> : <ArcWorkspace arcs={arcs} setArcs={setArcs} />}
    </>
  );
}
