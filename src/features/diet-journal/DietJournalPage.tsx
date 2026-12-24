import { useState, type FormEvent, type ReactNode } from "react";
import { useUserDocument } from "../../hooks/useUserDocument";
import { useToday } from "../../hooks/useToday";
import { dateOffset, emptyEntry, EMPTY_DIET, estimatePlan, estimatePlanPreview, planWarning, weightAverage, type Activity, type DietData, type DietEntry, type DietGoal, type GoalKind, type Sex } from "./diet";
import "./diet-journal.css";

const initialGoal: DietGoal = { kind: "lose", weight: 0, targetWeight: 0, pace: 0.25, age: 0, height: 0, sex: "unspecified", activity: "sedentary", workouts: 0, context: "", eligible: false };
const formatNumber = (value: number, digits = 0) => value.toLocaleString("fr-FR", { minimumFractionDigits: digits, maximumFractionDigits: digits });
const displayDate = (date: string, options: Intl.DateTimeFormatOptions) => new Date(`${date}T12:00:00`).toLocaleDateString("fr-FR", options);

function Choice<T extends string | number>({ values, value, onChange }: { values: { value: T; label: string; detail?: string }[]; value: T; onChange: (value: T) => void }) {
  return <div className="diet-choices">{values.map((item) => <button key={item.value} type="button" className={value === item.value ? "selected" : ""} aria-pressed={value === item.value} onClick={() => onChange(item.value)}>{item.label}{item.detail && <small>{item.detail}</small>}</button>)}</div>;
}

function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`diet-card ${className}`}>{children}</section>;
}

export function GoalForm({ goal, onSave, onCancel }: { goal: DietGoal | null; onSave: (goal: DietGoal) => Promise<boolean>; onCancel: () => void }) {
  const [draft, setDraft] = useState<DietGoal>(goal ?? initialGoal);
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const { plan, weeks, adjustment, basal, expenditure, message } = estimatePlanPreview(draft);
  const warning = planWarning(draft, plan);
  const projectedDate = weeks !== null ? new Date(Date.now() + weeks * 7 * 86400000) : null;
  const set = <K extends keyof DietGoal>(key: K, value: DietGoal[K]) => setDraft((current) => ({ ...current, [key]: value }));
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if ((draft.kind === "lose" && draft.targetWeight >= draft.weight) || (draft.kind === "gain" && draft.targetWeight <= draft.weight)) {
      setSubmitError("Le poids visé doit correspondre au sens de ton objectif.");
      return;
    }
    setSaving(true);
    setSubmitError("");
    try {
      const saved = await onSave(draft.kind === "maintain" ? { ...draft, targetWeight: draft.weight } : draft);
      if (!saved) setSubmitError("Ton objectif n’a pas été enregistré. Réessaie.");
    } catch (error: unknown) {
      setSubmitError(error instanceof Error ? error.message : "Impossible d’enregistrer ton objectif.");
    } finally {
      setSaving(false);
    }
  };
  return <main className="diet-page">
    <button type="button" className="diet-secondary" onClick={onCancel} disabled={saving}>‹ &nbsp; Retour au Diet journal</button>
    <header className="diet-title"><h1>Mon objectif</h1><p>Dis-nous d’où tu pars et où tu veux aller. Les estimations restent indicatives et peuvent être ajustées.</p></header>
    <form onSubmit={(event) => void submit(event)} aria-busy={saving}>
      <fieldset className="diet-form-layout diet-form-fields" disabled={saving}>
      <div className="diet-stack">
        <Card><h2>1 · Mon objectif</h2>
          <Choice<GoalKind> value={draft.kind} onChange={(value) => set("kind", value)} values={[{ value: "lose", label: "Perdre du poids" }, { value: "maintain", label: "Me maintenir" }, { value: "gain", label: "Prendre du poids" }]} />
          <div className="diet-fields"><label>Poids actuel (kg)<input type="number" min="30" max="300" step="0.1" required value={draft.weight || ""} onChange={(e) => set("weight", e.currentTarget.valueAsNumber || 0)} /></label>{draft.kind !== "maintain" && <label>Poids visé (kg)<input type="number" min="30" max="300" step="0.1" required value={draft.targetWeight || ""} onChange={(e) => set("targetWeight", e.currentTarget.valueAsNumber || 0)} /></label>}</div>
          {draft.kind !== "maintain" && <><label className="diet-label">Rythme souhaité</label><Choice<number> value={draft.pace} onChange={(value) => set("pace", value)} values={[{ value: 0.25, label: "Doux · 0,25 kg / sem." }, { value: 0.5, label: "Modéré · 0,5 kg / sem." }, { value: 0.75, label: "Soutenu · 0,75 kg / sem." }]} /><p className="diet-muted">Le rythme réel varie d’une personne à l’autre.</p></>}
        </Card>
        <Card><h2>2 · Mon point de départ</h2>
          <div className="diet-fields"><label>Âge<input type="number" min="18" max="120" required value={draft.age || ""} onChange={(e) => set("age", e.currentTarget.valueAsNumber || 0)} /></label><label>Taille (cm)<input type="number" min="120" max="230" required value={draft.height || ""} onChange={(e) => set("height", e.currentTarget.valueAsNumber || 0)} /></label></div>
          <label className="diet-label">Sexe, pour la formule de calcul</label><Choice<Sex> value={draft.sex} onChange={(value) => set("sex", value)} values={[{ value: "female", label: "Femme" }, { value: "male", label: "Homme" }, { value: "unspecified", label: "Préfère ne pas dire" }]} />
          <label className="diet-label">Activité au quotidien</label><div className="diet-activity"><Choice<Activity> value={draft.activity} onChange={(value) => set("activity", value)} values={[{ value: "sedentary", label: "Plutôt sédentaire", detail: "bureau, peu de marche" }, { value: "active", label: "Assez actif", detail: "marche, debout souvent" }, { value: "very-active", label: "Très actif", detail: "travail physique" }]} /></div>
          <label className="diet-label">Séances de sport par semaine</label><Choice<number> value={draft.workouts} onChange={(value) => set("workouts", value)} values={Array.from({ length: 7 }, (_, value) => ({ value, label: String(value) }))} />
        </Card>
        <Card><h2>3 · Mon contexte <small>(facultatif)</small></h2><p className="diet-muted">Comme dans une conversation : préférences, contraintes, ce qui a déjà marché ou pas.</p><textarea aria-label="Mon contexte" maxLength={4000} value={draft.context} onChange={(e) => set("context", e.currentTarget.value)} placeholder="Ce que tu souhaites garder en mémoire…" /></Card>
      </div>
      <aside className="diet-stack">
        <Card className="diet-plan"><p className="diet-eyebrow">TON PLAN ESTIMÉ</p>
          <div className="diet-plan-kpis"><div><small>Calories</small><strong>{plan ? formatNumber(plan.calories) : "—"}</strong><small>kcal par jour</small></div><div><small>Protéines</small><strong>{plan ? formatNumber(plan.protein) : "—"}</strong><small>g par jour</small></div></div>
          <div className="diet-plan-details" aria-live="polite"><span>Métabolisme de base <b>{basal !== null ? `${formatNumber(basal)} kcal` : "—"}</b></span><span>Dépense totale estimée <b>{expenditure !== null ? `${formatNumber(expenditure)} kcal` : "—"}</b></span><span>Ajustement théorique <b>{adjustment !== null ? `${adjustment > 0 ? "+" : ""}${formatNumber(adjustment)} kcal` : "—"}</b></span><span>Durée théorique <b>{weeks !== null ? `${formatNumber(weeks, 1)} semaines` : "—"}</b></span><span>Objectif estimé vers <b>{projectedDate ? projectedDate.toLocaleDateString("fr-FR", { month: "short", year: "numeric" }) : "—"}</b></span></div>
          <label className="diet-eligibility"><input type="checkbox" checked={draft.eligible} onChange={(e) => set("eligible", e.currentTarget.checked)} /> Je confirme ne pas être enceinte ou allaitante et ne pas avoir de trouble alimentaire ou de condition médicale nécessitant un suivi nutritionnel.</label>
          {message && <p className="diet-muted" role="status">{message}</p>}
          {warning && <p className="diet-warning" role="status">{warning}</p>}
          {submitError && <p className="storage-error" role="alert">{submitError}</p>}
          <button type="submit" className="diet-primary diet-wide">{saving ? "Enregistrement…" : "Enregistrer mon objectif"}</button>
          <p className="diet-muted">Durée et ajustement théoriques, sans garantie. Estimations Mifflin-St Jeor pour adultes de 18 à 65 ans, sans avis médical. Le calcul nécessite le sexe utilisé par la formule. L’activité et les protéines sont approximatives ; demande conseil en cas de doute.</p>
        </Card>
        <Card className="diet-note">↻ &nbsp; Tu peux modifier ton objectif lorsque ta situation change.</Card>
      </aside>
      </fieldset>
    </form>
  </main>;
}

function Metric({ title, value, detail, color }: { title: string; value: string; detail: string; color: string }) {
  return <div className={`diet-metric ${color}`}><small>{title}</small><strong>{value}</strong><span>{detail}</span></div>;
}

function WeightChart({ entries, today, hidden }: { entries: DietEntry[]; today: string; hidden: boolean }) {
  const [all, setAll] = useState(false);
  const weights = entries.filter((entry) => entry.weight !== null && entry.date <= today && (all || entry.date >= dateOffset(today, -29))).sort((a, b) => a.date.localeCompare(b.date));
  const values = weights.map((entry) => entry.weight as number);
  const min = Math.min(...values) - 0.5, max = Math.max(...values) + 0.5;
  const start = weights.length ? new Date(`${weights[0].date}T12:00:00`).getTime() : 0;
  const end = weights.length ? new Date(`${weights[weights.length - 1].date}T12:00:00`).getTime() : 0;
  const x = (date: string) => end === start ? 50 : 5 + (new Date(`${date}T12:00:00`).getTime() - start) / (end - start) * 90;
  const y = (weight: number) => 92 - (weight - min) / (max - min) * 80;
  const line = weights.map((entry) => `${x(entry.date)},${y(weightAverage(entries, entry.date) ?? entry.weight!)}`).join(" ");
  return <Card className="diet-chart"><div className="diet-card-heading"><div><h2>Ma courbe de poids</h2><p className="diet-muted">Les points sont les pesées, le trait est la moyenne sur 7 jours.</p></div><Choice<number> value={all ? 1 : 0} onChange={(value) => setAll(value === 1)} values={[{ value: 0, label: "30 jours" }, { value: 1, label: "Tout" }]} /></div>
    {hidden ? <p className="diet-placeholder">Poids masqué.</p> : !weights.length ? <p className="diet-placeholder">Ajoute une pesée pour voir ta courbe.</p> : <><svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="Évolution du poids et moyenne sur sept jours">{[12, 32, 52, 72, 92].map((n) => <line key={n} x1="5" x2="95" y1={n} y2={n} stroke="#eadfed" strokeWidth=".35" />)}<polyline points={line} fill="none" stroke="#714582" strokeWidth=".8" vectorEffect="non-scaling-stroke" />{weights.map((entry) => <circle key={entry.date} cx={x(entry.date)} cy={y(entry.weight!)} r=".7" fill="#f99bbd" />)}</svg><div className="diet-chart-labels"><span>{displayDate(weights[0].date, { day: "numeric", month: "short" })}</span><span>{displayDate(weights[weights.length - 1].date, { day: "numeric", month: "short" })}</span></div></>}
  </Card>;
}

export function Journal({ data, setData, onEdit, hideWeight, setHideWeight }: { data: DietData; setData: React.Dispatch<React.SetStateAction<DietData>>; onEdit: () => void; hideWeight: boolean; setHideWeight: React.Dispatch<React.SetStateAction<boolean>> }) {
  const today = useToday();
  const [date, setDate] = useState(today);
  const [draft, setDraft] = useState<DietEntry>(() => data.entries[today] ?? emptyEntry(today));
  const [entryError, setEntryError] = useState("");
  const entries = Object.values(data.entries).sort((a, b) => b.date.localeCompare(a.date));
  const goal = data.goal!;
  const plan = estimatePlan(goal);
  const warning = planWarning(goal, plan);
  const average = weightAverage(entries, today);
  const todayEntry = data.entries[today];
  const latestWeight = entries.find((entry) => entry.date <= today && entry.weight !== null)?.weight ?? null;
  const inRange = (entry: DietEntry) => plan && entry.calories !== null && entry.calories >= plan.calories * 0.9 && entry.calories <= plan.calories * 1.1;
  const withCalories = entries.filter((entry) => entry.calories !== null);
  const inTarget = plan && withCalories.length ? Math.round(withCalories.filter(inRange).length / withCalories.length * 100) : null;
  const set = <K extends keyof DietEntry>(key: K, value: DietEntry[K]) => setDraft((current) => ({ ...current, [key]: value }));
  function changeDate(next: string) { if (!next) return; setDate(next); setDraft(data.entries[next] ?? emptyEntry(next)); setEntryError(""); }
  function save(event: FormEvent) {
    event.preventDefault();
    if (!draft.meals.trim() && draft.calories === null && draft.protein === null && draft.weight === null && !draft.sport && !draft.sportDetails.trim()) {
      setEntryError("Ajoute au moins une information avant d’enregistrer.");
      return;
    }
    setEntryError("");
    setData((current) => ({ ...current, entries: { ...current.entries, [date]: { ...draft, date } } }));
  }
  const days = Array.from({ length: 14 }, (_, index) => dateOffset(today, index - 13));
  const year = Number(today.slice(0, 4));
  const start = `${year}-01-01`;
  const yearDays = Math.round((new Date(year + 1, 0, 1).getTime() - new Date(year, 0, 1).getTime()) / 86400000);
  const startWeight = data.startingWeight ?? goal.weight;
  const progress = latestWeight !== null && goal.targetWeight !== startWeight ? Math.max(0, Math.min(100, (latestWeight - startWeight) / (goal.targetWeight - startWeight) * 100)) : 0;
  return <main className="diet-page">
    <header className="diet-header"><div><p className="diet-eyebrow">{displayDate(today, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p><h1>Diet journal</h1><p>Raconte ta journée, sans pression : ce qui compte, c’est la tendance.</p></div><div className="diet-actions"><button type="button" className="diet-secondary" onClick={() => setHideWeight(!hideWeight)}>{hideWeight ? "Afficher le poids" : "Masquer le poids"}</button><button type="button" className="diet-primary" onClick={onEdit}>Mon objectif</button></div></header>
    <div className="diet-metrics"><Metric title="Poids du jour" value={!hideWeight && todayEntry?.weight != null ? `${formatNumber(todayEntry.weight, 1)} kg` : "—"} detail="pesée du jour" color="pink" /><Metric title="Moyenne 7 jours" value={!hideWeight && average !== null ? `${formatNumber(average, 1)} kg` : "—"} detail="pesées disponibles" color="blue" /><Metric title="Depuis le début" value={!hideWeight && latestWeight !== null && data.startingWeight !== null ? `${formatNumber(latestWeight - data.startingWeight, 1)} kg` : "—"} detail={hideWeight ? "poids masqué" : `objectif : ${formatNumber(goal.targetWeight, 1)} kg`} color="lilac" /><Metric title="Jours de suivi" value={String(entries.length)} detail="journées enregistrées" color="yellow" /><Metric title="Dans la cible" value={inTarget === null ? "—" : `${inTarget} %`} detail="des jours avec calories" color="green" /></div>
    <div className="diet-review-grid">
      <Card><h2>Ma journée</h2><p className="diet-muted">Écris comme tu parlerais à un ami, quantités approximatives acceptées.</p>
        <form className="diet-entry" onSubmit={save}><label>Journée<input type="date" max={today} value={date} onChange={(e) => changeDate(e.currentTarget.value)} required /></label><label>Mes repas<textarea rows={6} maxLength={5000} value={draft.meals} onChange={(e) => set("meals", e.currentTarget.value)} placeholder="Petit-déjeuner, déjeuner, collation, dîner…" /></label>
          <div className="diet-fields"><label>Calories (kcal) <small>facultatif</small><input type="number" min="0" max="10000" value={draft.calories ?? ""} onChange={(e) => set("calories", e.currentTarget.value === "" ? null : e.currentTarget.valueAsNumber)} /></label><label>Protéines (g) <small>facultatif</small><input type="number" min="0" max="1000" step="0.1" value={draft.protein ?? ""} onChange={(e) => set("protein", e.currentTarget.value === "" ? null : e.currentTarget.valueAsNumber)} /></label></div>
          <div><label className="diet-label">Ce chiffre est</label><Choice<number> value={draft.proteinExact ? 1 : 0} onChange={(value) => set("proteinExact", value === 1)} values={[{ value: 0, label: "Estimé" }, { value: 1, label: "Exact" }]} /></div>
          {hideWeight ? <p className="diet-muted">Pesée masquée.</p> : <label>Pesée du matin (kg)<input type="number" min="30" max="300" step="0.1" value={draft.weight ?? ""} onChange={(e) => set("weight", e.currentTarget.value === "" ? null : e.currentTarget.valueAsNumber)} /></label>}
          <div><label className="diet-label">Sport du jour</label><Choice<string> value={draft.sport} onChange={(value) => set("sport", value)} values={["Course", "Muscu", "Marche", "Vélo", "Yoga", "Aucun sport"].map((value) => ({ value, label: value }))} /></div><input aria-label="Détails du sport" maxLength={500} value={draft.sportDetails} onChange={(e) => set("sportDetails", e.currentTarget.value)} placeholder="Détails de ta séance…" />
          {entryError && <p className="storage-error" role="alert">{entryError}</p>}
          <div className="diet-actions"><button className="diet-primary" type="submit">Enregistrer ma journée</button><button className="diet-secondary" type="button" onClick={() => { setDraft(emptyEntry(date)); setEntryError(""); }}>Nouvelle saisie</button></div>
        </form>
      </Card>
      <Card className="diet-debrief"><div className="diet-card-heading"><h2>Le débrief du jour</h2><small>{displayDate(date, { day: "numeric", month: "long" })}</small></div><div className="diet-rings"><div className="diet-ring blue"><strong>{data.entries[date]?.calories != null ? formatNumber(data.entries[date].calories!) : "—"}</strong><small>KCAL</small></div><div className="diet-ring pink"><strong>{data.entries[date]?.protein != null ? formatNumber(data.entries[date].protein!) : "—"}</strong><small>G PROT.</small></div><div className="diet-ring-targets"><b>Cible : {plan ? `${formatNumber(plan.calories)} kcal` : "—"}</b><b>Cible : {plan ? `${formatNumber(plan.protein)} g de protéines` : "—"}</b></div></div><div className="diet-debrief-note"><p className="diet-eyebrow">LE MOT DE LA JOURNÉE</p><p>L’analyse IA n’est pas encore disponible. Tes saisies restent accessibles dans ton journal.</p></div></Card>
    </div>
    <div className="diet-chart-grid"><WeightChart entries={entries} today={today} hidden={hideWeight} /><Card><h2>Mon objectif</h2><p className="diet-muted">{hideWeight ? "Poids masqué" : `${formatNumber(startWeight, 1)} kg → ${formatNumber(goal.targetWeight, 1)} kg`}</p><div className="diet-goal-line">{!hideWeight && <span style={{ width: `${progress}%` }} />}</div><div className="diet-plan-details"><span>Calories <b>{plan ? `${formatNumber(plan.calories)} kcal / jour` : "—"}</b></span><span>Protéines <b>{plan ? `${formatNumber(plan.protein)} g / jour` : "—"}</b></span><span>Rythme visé <b>{goal.kind === "maintain" ? "Maintien" : `${formatNumber(goal.pace, 2)} kg / semaine`}</b></span></div>{warning && <p className="diet-warning" role="status">{warning}</p>}<p className="diet-muted">{plan ? "Ces cibles sont des estimations, pas un avis médical." : "Aucune cible nutritionnelle n’est disponible. Ouvre « Mon objectif » pour voir les conditions du calcul."}</p></Card></div>
    <Card><div className="diet-card-heading"><div><h2>Mes 14 derniers jours</h2><p className="diet-muted">Calories saisies manuellement ; la cible correspond à ± 10 % de l’estimation actuelle. Point rose : protéines atteintes.</p></div></div><div className="diet-bars">{days.map((day) => { const entry = data.entries[day]; const calories = entry?.calories; const max = Math.max(plan?.calories ?? 0, ...days.map((d) => data.entries[d]?.calories ?? 0), 1); return <div key={day}><small>{calories != null ? formatNumber(calories) : ""}</small><i style={{ height: calories != null ? `${Math.max(3, calories / max * 100)}%` : "3px" }} className={calories == null || !plan ? "" : inRange(entry) ? "in-range" : calories < plan.calories * 0.9 ? "below" : "above"} /><em className={plan && entry?.protein != null && entry.protein >= plan.protein ? "reached" : ""} /><span>{displayDate(day, { weekday: "short" }).slice(0, 1)}</span></div>; })}</div></Card>
    <Card><div className="diet-card-heading"><div><h2>Mon année de suivi</h2><p className="diet-muted">Un carré par jour. Les jours sans saisie restent neutres, pas de culpabilité.</p></div><strong>{entries.filter((entry) => entry.date.startsWith(String(year))).length} jours suivis</strong></div><div className="diet-year" aria-label="Jours de suivi de l’année">{Array.from({ length: yearDays }, (_, index) => { const day = dateOffset(start, index); return <i key={day} className={data.entries[day] ? "filled" : ""} title={`${day} : ${data.entries[day] ? "journée enregistrée" : "aucune saisie"}`} />; })}</div></Card>
    <Card><h2>Les derniers jours</h2>{entries.length ? entries.slice(0, 14).map((entry) => <div className="diet-history" key={entry.date}><button type="button" onClick={() => { changeDate(entry.date); window.scrollTo({ top: 0, behavior: "smooth" }); }}>{displayDate(entry.date, { day: "numeric", month: "long" })}</button><div>{entry.calories !== null && <span>{formatNumber(entry.calories)} kcal</span>}{entry.protein !== null && <span>{formatNumber(entry.protein)} g</span>}{!hideWeight && entry.weight !== null && <span>{formatNumber(entry.weight, 1)} kg</span>}</div><p>{entry.meals || entry.sport || "Journée enregistrée"}</p></div>) : <p className="diet-muted">Aucune journée enregistrée pour le moment.</p>}</Card>
  </main>;
}

export function DietJournalPage({ userId }: { userId: string }) {
  const { data, setData, isLoading, isLoaded, error, retrySave, saveNow } = useUserDocument(userId, "diet_journal", EMPTY_DIET);
  const [editing, setEditing] = useState(false);
  const [hideWeight, setHideWeight] = useState(false);
  if (isLoading) return <p role="status">Chargement du Diet journal…</p>;
  if (!isLoaded) return <main className="diet-page"><p className="storage-error" role="alert">Impossible de charger le journal : {error}</p><button className="diet-secondary" type="button" onClick={() => window.location.reload()}>Réessayer</button></main>;
  return <>{error && <div className="diet-page"><p className="storage-error" role="alert">Enregistrement impossible : {error}</p>{!editing && <button className="diet-secondary" type="button" onClick={retrySave}>Réessayer</button>}</div>}{editing ? <GoalForm goal={data.goal} onCancel={() => setEditing(false)} onSave={async (goal) => { const saved = await saveNow({ ...data, goal, startingWeight: data.startingWeight ?? goal.weight }); if (saved) setEditing(false); return saved; }} /> : data.goal ? <Journal data={data} setData={setData} onEdit={() => setEditing(true)} hideWeight={hideWeight} setHideWeight={setHideWeight} /> : <main className="diet-page"><header className="diet-title"><h1>Diet journal</h1><p>Un espace pour suivre tes journées à ton rythme, sans pression.</p></header><Card><h2>Commencer mon Diet journal</h2><p className="diet-muted">Définis ton objectif puis retrouve ici tes repas, tes activités et ton suivi.</p><p className="diet-muted">Ces données de santé seront enregistrées dans ton compte Supabase. L’analyse IA n’est pas encore disponible.</p><button type="button" className="diet-primary mt-6" onClick={() => setEditing(true)}>Commencer mon Diet journal</button></Card></main>}</>;
}
