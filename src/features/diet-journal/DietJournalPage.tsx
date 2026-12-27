import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "../../components/ui/tooltip";
import { useUserDocument } from "../../hooks/useUserDocument";
import { useToday } from "../../hooks/useToday";
import { requestAiWorker } from "../../lib/aiWorker";
import { dateOffset, debriefInput, effectiveNutritionTargets, emptyEntry, EMPTY_DIET, estimatePlan, estimatePlanPreview, invalidateChangedDebriefs, planCalculation, planWarning, sameDebriefInput, weightAverage, type Activity, type DietData, type DietEntry, type DietGoal, type GoalKind, type Sex } from "./diet";
import "./diet-journal.css";

const initialGoal: DietGoal = { kind: "lose", weight: 0, targetWeight: 0, pace: 0.25, age: 0, height: 0, sex: "unspecified", activity: "sedentary", workouts: 0, context: "", eligible: false, customCalories: null, customProtein: null };
const formatNumber = (value: number, digits = 0) => value.toLocaleString("fr-FR", { minimumFractionDigits: digits, maximumFractionDigits: digits });
const displayDate = (date: string, options: Intl.DateTimeFormatOptions) => new Date(`${date}T12:00:00`).toLocaleDateString("fr-FR", options);
const measurementDate = (date: string) => displayDate(date, { day: "2-digit", month: "2-digit", year: "numeric" });
const displayCalculation = (value: number) => value.toLocaleString("fr-FR", { maximumFractionDigits: 3 });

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
  const calculation = plan ? planCalculation(draft) : null;
  const warning = planWarning(draft, plan);
  const projectedDate = weeks !== null ? new Date(Date.now() + weeks * 7 * 86400000) : null;
  const set = <K extends keyof DietGoal>(key: K, value: DietGoal[K]) => setDraft((current) => ({ ...current, [key]: value }));
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if ((draft.kind === "lose" && draft.targetWeight >= draft.weight) || (draft.kind === "gain" && draft.targetWeight <= draft.weight)) {
      setSubmitError("Le poids visé doit correspondre au sens de ton objectif.");
      return;
    }
    if (
      (draft.customCalories !== null && draft.customCalories !== undefined &&
        (!Number.isFinite(draft.customCalories) || draft.customCalories <= 0)) ||
      (draft.customProtein !== null && draft.customProtein !== undefined &&
        (!Number.isFinite(draft.customProtein) || draft.customProtein <= 0))
    ) {
      setSubmitError("Tes objectifs personnalisés doivent être des valeurs numériques strictement positives.");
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
  return <main className="diet-page padding-top-0">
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
          <TooltipProvider>
            <div className="diet-plan-kpis">
              {plan && calculation ? <>
                <Tooltip>
                  <TooltipTrigger asChild><button type="button" className="diet-plan-kpi" aria-label="Détail du calcul des calories"><small>Calories</small><strong>{formatNumber(plan.calories)}</strong><small>kcal par jour ⓘ</small></button></TooltipTrigger>
                  <TooltipContent className="diet-calculation-tooltip" showArrow={false}>
                    <strong>Formule de Mifflin-St Jeor</strong>
                    <span>10 × {displayCalculation(draft.weight)} kg + 6,25 × {displayCalculation(draft.height)} cm − 5 × {draft.age} ans {draft.sex === "male" ? "+ 5" : "− 161"} = {displayCalculation(calculation.basal)} kcal</span>
                    <span>Dépense : {displayCalculation(calculation.basal)} × {displayCalculation(calculation.activityFactor)} = {displayCalculation(calculation.expenditure)} kcal</span>
                    <span>Ajustement : {displayCalculation(calculation.adjustment)} kcal ; total arrondi : {formatNumber(plan.calories)} kcal/jour.</span>
                    <small>Les valeurs intermédiaires sont arrondies pour l’affichage.</small>
                  </TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger asChild><button type="button" className="diet-plan-kpi" aria-label="Détail du calcul des protéines"><small>Protéines</small><strong>{formatNumber(plan.protein)}</strong><small>g par jour ⓘ</small></button></TooltipTrigger>
                  <TooltipContent className="diet-calculation-tooltip" showArrow={false}>
                    <strong>Estimation des protéines</strong>
                    <span>{displayCalculation(draft.weight)} kg × {displayCalculation(calculation.proteinFactor)} g/kg = {formatNumber(plan.protein)} g/jour après arrondi.</span>
                    <span>Coefficient choisi selon l’activité quotidienne et les {draft.workouts} séance{draft.workouts === 1 ? "" : "s"} de sport par semaine.</span>
                  </TooltipContent>
                </Tooltip>
              </> : <><div><small>Calories</small><strong>—</strong><small>kcal par jour</small></div><div><small>Protéines</small><strong>—</strong><small>g par jour</small></div></>}
            </div>
          </TooltipProvider>
          <div className="diet-custom-targets">
            <label>Objectif calorique personnalisé (kcal)<input type="number" min="1" max="10000" step="1" value={draft.customCalories ?? ""} onChange={(event) => set("customCalories", event.currentTarget.value === "" ? null : event.currentTarget.valueAsNumber)} /></label>
            <label>Objectif protéiné personnalisé (g)<input type="number" min="1" max="1000" step="0.1" value={draft.customProtein ?? ""} onChange={(event) => set("customProtein", event.currentTarget.value === "" ? null : event.currentTarget.valueAsNumber)} /></label>
          </div>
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
  const [activeWeight, setActiveWeight] = useState<DietEntry | null>(null);
  const weights = entries.filter((entry) => entry.weight !== null && entry.date <= today && (all || entry.date >= dateOffset(today, -29))).sort((a, b) => a.date.localeCompare(b.date));
  const values = weights.map((entry) => entry.weight as number);
  const averages = weights.map((entry) => weightAverage(entries, entry.date) ?? entry.weight!);
  const range = values.length ? [...values, ...averages] : [0];
  const min = Math.floor((Math.min(...range) - 0.5) * 10) / 10;
  const max = Math.ceil((Math.max(...range) + 0.5) * 10) / 10;
  const start = weights.length ? new Date(`${weights[0].date}T12:00:00`).getTime() : 0;
  const end = weights.length ? new Date(`${weights[weights.length - 1].date}T12:00:00`).getTime() : 0;
  const x = (date: string) => end === start ? 50 : 5 + (new Date(`${date}T12:00:00`).getTime() - start) / (end - start) * 90;
  const y = (weight: number) => 92 - (weight - min) / (max - min) * 80;
  const measurementsLine = weights.map((entry) => `${x(entry.date)},${y(entry.weight!)}`).join(" ");
  const averageLine = weights.map((entry, index) => `${x(entry.date)},${y(averages[index])}`).join(" ");
  return <Card className="diet-chart"><div className="diet-card-heading"><div><h2>Ma courbe de poids</h2><p className="diet-muted">Trait plein : pesées. Pointillé : moyenne sur 7 jours.</p></div><Choice<number> value={all ? 1 : 0} onChange={(value) => setAll(value === 1)} values={[{ value: 0, label: "30 jours" }, { value: 1, label: "Tout" }]} /></div>
    {hidden ? <p className="diet-placeholder">Poids masqué.</p> : !weights.length ? <p className="diet-placeholder">Ajoute une pesée pour voir ta courbe.</p> : <>
      <div className="diet-chart-graph">
        <div className="diet-chart-y-axis" aria-label="Poids en kilogrammes">
          {[0, 1, 2, 3, 4].map((index) => <span key={index} style={{ top: `${12 + index * 20}%` }}>{(max - (max - min) * index / 4).toLocaleString("fr-FR", { maximumFractionDigits: 2 })} kg</span>)}
        </div>
        <div className="diet-chart-wrap">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="Évolution du poids et moyenne sur sept jours">
            {[12, 32, 52, 72, 92].map((n) => <line key={n} x1="5" x2="95" y1={n} y2={n} stroke="#eadfed" strokeWidth=".35" />)}
            <polyline points={averageLine} fill="none" stroke="var(--theme-primary, #714582)" strokeWidth="1.5" strokeDasharray="4 3" vectorEffect="non-scaling-stroke" />
            <polyline points={measurementsLine} fill="none" stroke="#d65f8e" strokeWidth="2" vectorEffect="non-scaling-stroke" />
          </svg>
          {weights.map((entry) => <button
            key={entry.date}
            type="button"
            className="diet-chart-point"
            style={{ left: `${x(entry.date)}%`, top: `${y(entry.weight!)}%` }}
            aria-label={`${measurementDate(entry.date)} : ${formatNumber(entry.weight!, 1)} kg`}
            onMouseEnter={() => setActiveWeight(entry)}
            onMouseLeave={() => setActiveWeight(null)}
            onFocus={() => setActiveWeight(entry)}
            onBlur={() => setActiveWeight(null)}
            onClick={() => setActiveWeight(entry)}
          />)}
          {activeWeight && <div className="diet-weight-tooltip" role="tooltip"><strong>{measurementDate(activeWeight.date)}</strong><span>{formatNumber(activeWeight.weight!, 1)} kg</span></div>}
        </div>
        <div className="diet-chart-labels"><span>{displayDate(weights[0].date, { day: "numeric", month: "short" })}</span><span>{displayDate(weights[weights.length - 1].date, { day: "numeric", month: "short" })}</span></div>
      </div>
    </>}
  </Card>;
}

export function Journal({ data, setData, saveNow, onEdit, hideWeight, setHideWeight }: { data: DietData; setData: React.Dispatch<React.SetStateAction<DietData>>; saveNow: (value: DietData) => Promise<boolean>; onEdit: () => void; hideWeight: boolean; setHideWeight: React.Dispatch<React.SetStateAction<boolean>> }) {
  const today = useToday();
  const [date, setDate] = useState(today);
  const [draft, setDraft] = useState<DietEntry>(() => data.entries[today] ?? emptyEntry(today));
  const [entryError, setEntryError] = useState("");
  const [debriefError, setDebriefError] = useState("");
  const [generatingDebrief, setGeneratingDebrief] = useState(false);
  const debriefRequest = useRef<AbortController | null>(null);
  useEffect(() => () => { debriefRequest.current?.abort(); }, []);
  const entries = Object.values(data.entries).sort((a, b) => b.date.localeCompare(a.date));
  const goal = data.goal!;
  const plan = estimatePlan(goal);
  const targets = effectiveNutritionTargets(goal);
  const warning = planWarning(goal, plan);
  const average = weightAverage(entries, today);
  const todayEntry = data.entries[today];
  const latestWeight = entries.find((entry) => entry.date <= today && entry.weight !== null)?.weight ?? null;
  const inRange = (entry: DietEntry) => targets.calories !== null && entry.calories !== null && entry.calories >= targets.calories * 0.9 && entry.calories <= targets.calories * 1.1;
  const withCalories = entries.filter((entry) => entry.calories !== null);
  const inTarget = plan && withCalories.length ? Math.round(withCalories.filter(inRange).length / withCalories.length * 100) : null;
  const set = <K extends keyof DietEntry>(key: K, value: DietEntry[K]) => setDraft((current) => ({ ...current, [key]: value }));
  const savedEntry = data.entries[date];
  const hasUnsavedDebriefInput = !savedEntry || !sameDebriefInput(savedEntry, draft);
  function changeDate(next: string) { if (!next || generatingDebrief) return; setDate(next); setDraft(data.entries[next] ?? emptyEntry(next)); setEntryError(""); setDebriefError(""); }
  function save(event: FormEvent) {
    event.preventDefault();
    if (!draft.meals.trim() && draft.calories === null && draft.protein === null && draft.weight === null && !draft.sport && !draft.sportDetails.trim()) {
      setEntryError("Ajoute au moins une information avant d’enregistrer.");
      return;
    }
    setEntryError("");
    setData((current) => {
      const previous = current.entries[date];
      const debrief = previous && sameDebriefInput(previous, draft) ? previous.debrief : undefined;
      return invalidateChangedDebriefs(current, { ...current, entries: { ...current.entries, [date]: { ...draft, date, debrief } } });
    });
  }
  async function generateDebrief() {
    if (!savedEntry || hasUnsavedDebriefInput || generatingDebrief) return;
    const controller = new AbortController();
    debriefRequest.current = controller;
    setGeneratingDebrief(true);
    setDebriefError("");
    try {
      const result = await requestAiWorker({ action: "diet_debrief", entry: debriefInput(savedEntry, data) }, controller.signal);
      if (!result || typeof result !== "object" || !("debrief" in result) || typeof result.debrief !== "string" || !result.debrief.trim() || result.debrief.length > 1600) {
        throw new Error("La réponse du service IA est invalide.");
      }
      if (controller.signal.aborted) return;
      const saved = await saveNow({ ...data, entries: { ...data.entries, [date]: { ...savedEntry, debrief: result.debrief.trim() } } });
      if (!saved && !controller.signal.aborted) setDebriefError("Impossible d’enregistrer le débrief. Réessaie.");
    } catch (error: unknown) {
      if (!controller.signal.aborted) setDebriefError(error instanceof Error ? error.message : "Impossible de générer le débrief.");
    } finally {
      if (!controller.signal.aborted) { debriefRequest.current = null; setGeneratingDebrief(false); }
    }
  }
  const days = Array.from({ length: 14 }, (_, index) => dateOffset(today, index - 13));
  const year = Number(today.slice(0, 4));
  const start = `${year}-01-01`;
  const yearDays = Math.round((new Date(year + 1, 0, 1).getTime() - new Date(year, 0, 1).getTime()) / 86400000);
  const startWeight = data.startingWeight ?? goal.weight;
  const progress = latestWeight !== null && goal.targetWeight !== startWeight ? Math.max(0, Math.min(100, (latestWeight - startWeight) / (goal.targetWeight - startWeight) * 100)) : 0;
  return <main className="diet-page">
    <header className="diet-header"><div><h1>Diet journal</h1><p>Raconte ta journée, sans pression : ce qui compte, c’est la tendance.</p></div><div className="diet-actions"><button type="button" className="diet-secondary" onClick={() => setHideWeight(!hideWeight)}>{hideWeight ? "Afficher le poids" : "Masquer le poids"}</button><button type="button" className="diet-primary" disabled={generatingDebrief} onClick={onEdit}>Mon objectif</button></div></header>
    <div className="diet-metrics"><Metric title="Poids du jour" value={!hideWeight && todayEntry?.weight != null ? `${formatNumber(todayEntry.weight, 1)} kg` : "—"} detail="pesée du jour" color="pink" /><Metric title="Moyenne 7 jours" value={!hideWeight && average !== null ? `${formatNumber(average, 1)} kg` : "—"} detail="pesées disponibles" color="blue" /><Metric title="Depuis le début" value={!hideWeight && latestWeight !== null && data.startingWeight !== null ? `${formatNumber(latestWeight - data.startingWeight, 1)} kg` : "—"} detail={hideWeight ? "poids masqué" : `objectif : ${formatNumber(goal.targetWeight, 1)} kg`} color="lilac" /><Metric title="Jours de suivi" value={String(entries.length)} detail="journées enregistrées" color="yellow" /><Metric title="Dans la cible" value={inTarget === null ? "—" : `${inTarget} %`} detail="des jours avec calories" color="green" /></div>
    <div className="diet-review-grid">
      <Card><h2>Ma journée</h2><p className="diet-muted">Écris comme tu parlerais à un ami, quantités approximatives acceptées.</p>
        <form className="diet-entry" onSubmit={save}><fieldset className="diet-entry-fields" disabled={generatingDebrief}><label>Journée<input type="date" max={today} value={date} onChange={(e) => changeDate(e.currentTarget.value)} required /></label><label>Mes repas<textarea rows={6} maxLength={5000} value={draft.meals} onChange={(e) => set("meals", e.currentTarget.value)} placeholder="Petit-déjeuner, déjeuner, collation, dîner…" /></label>
          <div className="diet-fields"><label>Calories (kcal) <small>facultatif</small><input type="number" min="0" max="10000" value={draft.calories ?? ""} onChange={(e) => set("calories", e.currentTarget.value === "" ? null : e.currentTarget.valueAsNumber)} /></label><label>Protéines (g) <small>facultatif</small><input type="number" min="0" max="1000" step="0.1" value={draft.protein ?? ""} onChange={(e) => set("protein", e.currentTarget.value === "" ? null : e.currentTarget.valueAsNumber)} /></label></div>
          <details className="diet-estimate-details"><summary><span aria-hidden="true">i</span> Détail des valeurs estimées</summary><p>Aucun détail d’ingrédients n’est disponible : les repas sont actuellement saisis en texte libre. Les calories et protéines doivent donc être renseignées manuellement pour distinguer une valeur estimée d’une valeur exacte.</p></details>
          <div><label className="diet-label">Ce chiffre est</label><Choice<number> value={draft.proteinExact ? 1 : 0} onChange={(value) => set("proteinExact", value === 1)} values={[{ value: 0, label: "Estimé" }, { value: 1, label: "Exact" }]} /></div>
          {hideWeight ? <p className="diet-muted">Pesée masquée.</p> : <label>Pesée du matin (kg)<input type="number" min="30" max="300" step="0.1" value={draft.weight ?? ""} onChange={(e) => set("weight", e.currentTarget.value === "" ? null : e.currentTarget.valueAsNumber)} /></label>}
          <div><label className="diet-label">Sport du jour</label><Choice<string> value={draft.sport} onChange={(value) => set("sport", value)} values={["Course", "Muscu", "Marche", "Vélo", "Yoga", "Aucun sport"].map((value) => ({ value, label: value }))} /></div><input aria-label="Détails du sport" maxLength={500} value={draft.sportDetails} onChange={(e) => set("sportDetails", e.currentTarget.value)} placeholder="Détails de ta séance…" />
          {entryError && <p className="storage-error" role="alert">{entryError}</p>}
          <div className="diet-actions"><button className="diet-primary" type="submit">Enregistrer ma journée</button><button className="diet-secondary" type="button" onClick={() => { setDraft(emptyEntry(date)); setEntryError(""); }}>Nouvelle saisie</button></div>
        </fieldset></form>
      </Card>
      <Card className="diet-debrief"><div className="diet-card-heading"><h2>Le débrief du jour</h2><small>{displayDate(date, { day: "numeric", month: "long" })}</small></div><div className="diet-rings"><div className="diet-ring blue"><strong>{data.entries[date]?.calories != null ? formatNumber(data.entries[date].calories!) : "—"}</strong><small>KCAL</small></div><div className="diet-ring pink"><strong>{data.entries[date]?.protein != null ? formatNumber(data.entries[date].protein!) : "—"}</strong><small>G PROT.</small></div><div className="diet-ring-targets"><b>Cible : {targets.calories !== null ? `${formatNumber(targets.calories)} kcal` : "—"}</b><b>Cible : {targets.protein !== null ? `${formatNumber(targets.protein)} g de protéines` : "—"}</b></div></div><div className="diet-debrief-note">
        <p className="diet-eyebrow">LE MOT DE LA JOURNÉE</p>
        <p>{savedEntry?.debrief ? hideWeight ? "Débrief masqué : il peut mentionner le poids." : savedEntry.debrief : "Aucun débrief généré pour cette journée."}</p>
        <p className="diet-muted diet-warning" role="alert">En générant le débrief, tu envoies à Cloudflare et Groq les repas, calories et protéines de cette journée, tes objectifs nutritionnels actuels et ton contexte libre, ainsi que les pesées et activités des sept jours jusqu’à cette journée, même si le poids est masqué. Le contexte et les textes libres peuvent contenir des données de santé sensibles. Le débrief sera enregistré dans ton journal Supabase et ne constitue pas un avis médical.</p>
        {hasUnsavedDebriefInput && <p className="diet-muted">Enregistre ta journée avant de générer le débrief.</p>}
        {debriefError && <p className="storage-error" role="alert">{debriefError}</p>}
        <button type="button" className="diet-primary diet-debrief-button" disabled={generatingDebrief || hasUnsavedDebriefInput} onClick={() => void generateDebrief()}>{generatingDebrief ? "Génération…" : savedEntry?.debrief ? "Regénérer le débrief" : "Générer le débrief"}</button>
      </div></Card>
    </div>
    <div className="diet-chart-grid"><WeightChart entries={entries} today={today} hidden={hideWeight} /><Card><h2>Mon objectif</h2><p className="diet-muted">{hideWeight ? "Poids masqué" : `${formatNumber(startWeight, 1)} kg → ${formatNumber(goal.targetWeight, 1)} kg`}</p><div className="diet-goal-line">{!hideWeight && <span style={{ width: `${progress}%` }} />}</div><div className="diet-plan-details"><span>Calories <b>{targets.calories !== null ? `${formatNumber(targets.calories)} kcal / jour${goal.customCalories ? " · personnalisé" : ""}` : "—"}</b></span><span>Protéines <b>{targets.protein !== null ? `${formatNumber(targets.protein)} g / jour${goal.customProtein ? " · personnalisé" : ""}` : "—"}</b></span><span>Rythme visé <b>{goal.kind === "maintain" ? "Maintien" : `${formatNumber(goal.pace, 2)} kg / semaine`}</b></span></div>{warning && <p className="diet-warning" role="status">{warning}</p>}<p className="diet-muted">{plan ? "Ces cibles sont des estimations ou des objectifs personnalisés, pas un avis médical." : "Aucune cible nutritionnelle n’est disponible. Ouvre « Mon objectif » pour définir tes objectifs."}</p></Card></div>
    <Card><div className="diet-card-heading"><div><h2>Mes 14 derniers jours</h2><p className="diet-muted">Calories saisies manuellement ; la cible correspond à ± 10 % de l’objectif actuel. Point rose : protéines atteintes.</p></div></div><div className="diet-bars">{days.map((day) => { const entry = data.entries[day]; const calories = entry?.calories; const max = Math.max(targets.calories ?? 0, ...days.map((d) => data.entries[d]?.calories ?? 0), 1); return <div key={day}><small>{calories != null ? formatNumber(calories) : ""}</small><i style={{ height: calories != null ? `${Math.max(3, calories / max * 100)}%` : "3px" }} className={calories == null || targets.calories === null ? "" : inRange(entry) ? "in-range" : calories < targets.calories * 0.9 ? "below" : "above"} /><em className={targets.protein !== null && entry?.protein != null && entry.protein >= targets.protein ? "reached" : ""} /><span>{displayDate(day, { weekday: "short" }).slice(0, 1)}</span></div>; })}</div></Card>
    <Card><div className="diet-card-heading"><div><h2>Mon année de suivi</h2><p className="diet-muted">Un carré par jour. Les jours sans saisie restent neutres, pas de culpabilité.</p></div><strong>{entries.filter((entry) => entry.date.startsWith(String(year))).length} jours suivis</strong></div><div className="diet-year" aria-label="Jours de suivi de l’année">{Array.from({ length: yearDays }, (_, index) => { const day = dateOffset(start, index); return <i key={day} className={data.entries[day] ? "filled" : ""} title={`${day} : ${data.entries[day] ? "journée enregistrée" : "aucune saisie"}`} />; })}</div></Card>
    <Card><h2>Les derniers jours</h2>{entries.length ? entries.slice(0, 14).map((entry) => <div className="diet-history" key={entry.date}><button type="button" disabled={generatingDebrief} onClick={() => { changeDate(entry.date); window.scrollTo({ top: 0, behavior: "smooth" }); }}>{displayDate(entry.date, { day: "numeric", month: "long" })}</button><div>{entry.calories !== null && <span>{formatNumber(entry.calories)} kcal</span>}{entry.protein !== null && <span>{formatNumber(entry.protein)} g</span>}{!hideWeight && entry.weight !== null && <span>{formatNumber(entry.weight, 1)} kg</span>}</div><p>{entry.meals || entry.sport || "Journée enregistrée"}</p></div>) : <p className="diet-muted">Aucune journée enregistrée pour le moment.</p>}</Card>
  </main>;
}

export function DietJournalPage({ userId }: { userId: string }) {
  const { data, setData, isLoading, isLoaded, error, retrySave, saveNow } = useUserDocument(userId, "diet_journal", EMPTY_DIET);
  const [editing, setEditing] = useState(false);
  const [hideWeight, setHideWeight] = useState(false);
  if (isLoading) return <p role="status">Chargement du Diet journal…</p>;
  if (!isLoaded) return <main className="diet-page"><p className="storage-error" role="alert">Impossible de charger le journal : {error}</p><button className="diet-secondary" type="button" onClick={() => window.location.reload()}>Réessayer</button></main>;
  return <>{error && <div className="diet-page"><p className="storage-error" role="alert">Enregistrement impossible : {error}</p>{!editing && <button className="diet-secondary" type="button" onClick={retrySave}>Réessayer</button>}</div>}{editing ? <GoalForm goal={data.goal} onCancel={() => setEditing(false)} onSave={async (goal) => { const saved = await saveNow(invalidateChangedDebriefs(data, { ...data, goal, startingWeight: data.startingWeight ?? goal.weight })); if (saved) setEditing(false); return saved; }} /> : data.goal ? <Journal data={data} setData={setData} saveNow={saveNow} onEdit={() => setEditing(true)} hideWeight={hideWeight} setHideWeight={setHideWeight} /> : <main className="diet-page"><header className="diet-title"><h1>Diet journal</h1><p>Un espace pour suivre tes journées à ton rythme, sans pression.</p></header><Card><h2>Commencer mon Diet journal</h2><p className="diet-muted">Définis ton objectif puis retrouve ici tes repas, tes activités et ton suivi.</p><p className="diet-muted">Ces données de santé seront enregistrées dans ton compte Supabase. Le débrief IA est facultatif.</p><button type="button" className="diet-primary mt-6" onClick={() => setEditing(true)}>Commencer mon Diet journal</button></Card></main>}</>;
}
