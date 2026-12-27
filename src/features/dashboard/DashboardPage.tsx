import { useEffect, useState, type Dispatch, type FormEvent, type ReactNode, type SetStateAction } from "react";
import { ChevronDown, Plus, Trash2 } from "lucide-react";
import { ContextMenu } from "radix-ui";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "../../components/ui/collapsible";
import { OverviewPanel } from "../goals/components/OverviewPanel";
import { DashboardWelcome } from "./components/DashboardWelcome";
import type { Goal } from "../goals/types/goal";
import type { Arc } from "../arcs/types/arc";
import { weekKey } from "../arcs/services/arcDates";
import { getArcStats, getWeeklyCount, setDashboardWeeklyRule } from "../arcs/services/arcUtils";
import { useToday } from "../../hooks/useToday";
import { supabase } from "../../lib/supabase";
import { isFrequencyTaskDue, isRoutineActive, newId, setRoutineTaskChecked, type DashboardData, type Routine, type RoutineTask } from "./types";
import type { useGoogleCalendar } from "./useGoogleCalendar";
import "./dashboard.css";

interface Props {
  username: string;
  avatar: string | null;
  goals: Goal[];
  stats: { totalGoals: number; totalSteps: number; completedSteps: number; percentage: number };
  deadline: { month: string; goals: Goal[] } | null;
  victoriesCount: number;
  arcs: Arc[];
  setArcs: Dispatch<SetStateAction<Arc[]>>;
  routines: Routine[];
  data: DashboardData;
  setData: Dispatch<SetStateAction<DashboardData>>;
  onOpenSettings: () => void;
  calendar: ReturnType<typeof useGoogleCalendar>;
}

function Panel({ title, meta, children }: { title: string; meta?: string; children: ReactNode }) {
  return <Collapsible defaultOpen className="dashboard-card">
    <CollapsibleTrigger className="dashboard-collapse-trigger"><span>{title}</span><span className="dashboard-collapse-meta">{meta}<ChevronDown size={16} /></span></CollapsibleTrigger>
    <CollapsibleContent>{children}</CollapsibleContent>
  </Collapsible>;
}

function currentTime() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
}

export function DashboardPage({ username, avatar, goals, stats, deadline, victoriesCount, arcs, setArcs, routines, data, setData, onOpenSettings, calendar }: Props) {
  const today = useToday();
  const [time, setTime] = useState(currentTime);
  const [newTask, setNewTask] = useState("");
  const [note, setNote] = useState("");
  const [brainDump, setBrainDump] = useState("");
  const [aiError, setAiError] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  useEffect(() => {
    const timer = window.setInterval(() => setTime(currentTime()), 30000);
    const refresh = () => setTime(currentTime());
    window.addEventListener("focus", refresh);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, []);

  const activeRoutines = routines.flatMap<{ routine: Routine; tasks: RoutineTask[] }>((routine) => {
    if (routine.type !== "frequency") return isRoutineActive(routine, time) ? [{ routine, tasks: routine.tasks }] : [];
    const tasks = routine.tasks.filter((task) => isFrequencyTaskDue(task, today, data.routineChecks));
    return tasks.length ? [{ routine, tasks }] : [];
  });
  const checkedRoutines = data.routineChecks[today] ?? [];
  const pendingRoutines = activeRoutines.flatMap(({ routine, tasks }) => {
    const pending = tasks.filter((task) => !checkedRoutines.includes(task.id));
    return pending.length ? [`${routine.name} : ${pending.map((task) => task.title).join(", ")}`] : [];
  });
  const arc = arcs.find((item) => item.status === "active" && item.startDate <= today && item.endDate >= today);
  const week = weekKey(today);
  const weeklyRules = arc?.weeklyRules.filter((rule) =>
    (arc.weeklyDailyChecks?.[today] ?? []).includes(rule.id) || getWeeklyCount(arc, week, rule) < (rule.frequency ?? 1),
  ) ?? [];
  const doneTasks = data.tasks.filter((task) => task.completed).length;
  const streak = arc ? getArcStats(arc, today).streak : 0;
  const nextEvent = calendar.events.find((event) => !event.allDay && new Date(event.end).getTime() > Date.now())
    ?? calendar.events.find((event) => event.allDay && event.start <= today && today < event.end);

  function addTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = newTask.trim();
    if (!title) return;
    setData((current) => ({ ...current, tasks: [...current.tasks, { id: newId(), title, completed: false }] }));
    setNewTask("");
  }

  async function generateTasks() {
    const endpoint = import.meta.env.VITE_AI_WORKER_URL?.trim();
    if (!endpoint) { setAiError("La génération IA n’est pas encore configurée."); return; }
    if (!brainDump.trim()) { setAiError("Écris d’abord ce que tu souhaites organiser."); return; }
    setIsGenerating(true);
    setAiError("");
    try {
      const { data: sessionData, error: sessionError } = await supabase!.auth.getSession();
      if (sessionError) throw sessionError;
      if (!sessionData.session) throw new Error("Ta session a expiré. Reconnecte-toi.");
      const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${sessionData.session.access_token}` }, body: JSON.stringify({ text: brainDump.trim() }) });
      if (!response.ok) throw new Error(`Impossible d’organiser les tâches (erreur ${response.status}).`);
      const result: unknown = await response.json();
      if (!result || typeof result !== "object" || !("tasks" in result) || !Array.isArray(result.tasks) || !result.tasks.every((task: unknown) => typeof task === "string" && task.trim().length > 0)) throw new Error("La réponse du service IA est invalide.");
      const tasks: string[] = result.tasks;
      if (!tasks.length) throw new Error("Le service IA n’a proposé aucune tâche.");
      setData((current) => ({ ...current, tasks: [...current.tasks, ...tasks.map((title) => ({ id: newId(), title: title.trim(), completed: false }))] }));
      setBrainDump("");
    } catch (error: unknown) {
      setAiError(error instanceof Error ? error.message : "Impossible de contacter le service IA.");
    } finally { setIsGenerating(false); }
  }

  return <main className="dashboard-page">
    <header className="dashboard-top">
      <DashboardWelcome username={username} avatar={avatar} />
      <OverviewPanel className="dashboard-progress" goals={goals} stats={stats} deadline={deadline} />
    </header>
    <div className="dashboard-kpis"><span>🌸 <strong>{streak} j</strong> série en cours</span><span>✦ <strong>{stats.percentage} %</strong> année</span><span>✓ <strong>{doneTasks}</strong> tâches faites</span><span>★ <strong>{victoriesCount}</strong> victoires</span></div>
    <div className="dashboard-now"><span><small>MAINTENANT</small><strong>{pendingRoutines.length ? pendingRoutines.join(" · ") : "Rien à faire pour le moment"}</strong></span><span><small>ENSUITE</small><strong>{nextEvent ? `${nextEvent.allDay ? "Toute la journée" : new Date(nextEvent.start).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })} · ${nextEvent.title}` : calendar.connected ? "Pas d’autre événement aujourd’hui" : "Connecte ton agenda"}</strong></span></div>
    <div className="dashboard-columns">
      <div className="dashboard-column">
        <Panel title="Mes routines" meta={`${activeRoutines.length} en cours`}>
          {activeRoutines.length ? activeRoutines.map(({ routine, tasks }) => {
            const completed = tasks.filter((task) => checkedRoutines.includes(task.id)).length;
            return <div className="dashboard-routine" key={routine.id}><div className="dashboard-card-heading"><div><p className="dashboard-eyebrow">{routine.type === "frequency" ? "À faire aujourd’hui" : `${routine.start} – ${routine.end}`}</p><h3>{routine.name}</h3></div><strong>{completed}/{tasks.length}</strong></div><div className="dashboard-bar"><span style={{ width: `${tasks.length ? completed / tasks.length * 100 : 0}%` }} /></div>
              {tasks.map((task) => <label className="dashboard-check" key={task.id}><input type="checkbox" checked={checkedRoutines.includes(task.id)} onChange={(event) => {
                const checked = event.currentTarget.checked;
                setData((current) => {
                  return { ...current, routineChecks: setRoutineTaskChecked(current.routineChecks, today, task.id, checked) };
                });
              }} /><span>{task.title}</span></label>)}
            </div>;
          }) : <p className="dashboard-muted">Rien à faire pour le moment.</p>}
        </Panel>
        {arc && (arc.dailyRules.length > 0 || weeklyRules.length > 0) && <Panel title="Mon arc" meta={arc.name}>
          {arc.dailyRules.map((rule) => <label className="dashboard-check" key={rule.id}><input type="checkbox" checked={(arc.dailyChecks[today] ?? []).includes(rule.id)} onChange={(event) => { const checked = event.currentTarget.checked; setArcs((current) => current.map((item) => { if (item.id !== arc.id) return item; const existing = item.dailyChecks[today] ?? []; return { ...item, dailyChecks: { ...item.dailyChecks, [today]: checked ? [...new Set([...existing, rule.id])] : existing.filter((id) => id !== rule.id) } }; })); }} /><span>{rule.name}</span><small>quotidien</small></label>)}
          {weeklyRules.map((rule) => <label className="dashboard-check" key={rule.id}><input type="checkbox" checked={(arc.weeklyDailyChecks?.[today] ?? []).includes(rule.id)} onChange={(event) => { const checked = event.currentTarget.checked; setArcs((current) => current.map((item) => item.id === arc.id ? setDashboardWeeklyRule(item, today, rule, checked) : item)); }} /><span>{rule.name}</span><small>{getWeeklyCount(arc, week, rule)}/{rule.frequency ?? 1} cette semaine</small></label>)}
        </Panel>}
        <Panel title="Brain dump & to-do" meta={`${doneTasks}/${data.tasks.length} faites`}>
          <p className="dashboard-muted">Vide ta tête ici, on s’occupe de trier.</p>
          <textarea aria-label="Brain dump" placeholder="Tout ce qui te passe par la tête…" value={brainDump} onChange={(event) => setBrainDump(event.target.value)} />
          <div className="dashboard-actions"><button type="button" className="dashboard-primary" disabled={isGenerating} onClick={() => void generateTasks()}>{isGenerating ? "Organisation…" : "Organiser en to-do"}</button><button type="button" className="dashboard-secondary" onClick={() => setBrainDump("")}>Effacer</button></div>
          {aiError && <p className="storage-error" role="alert">{aiError}</p>}
          <form className="dashboard-inline dashboard-add-task" onSubmit={addTask}><input aria-label="Nouvelle tâche" value={newTask} maxLength={200} onChange={(event) => setNewTask(event.target.value)} placeholder="Ajouter une tâche manuellement…" /><button type="submit" className="dashboard-primary" disabled={!newTask.trim()}><Plus size={16} /> Ajouter</button></form>
          {data.tasks.map((task) => <div className="dashboard-task-row" key={task.id}><label className="dashboard-check"><input type="checkbox" checked={task.completed} onChange={(event) => { const checked = event.currentTarget.checked; setData((current) => ({ ...current, tasks: current.tasks.map((item) => item.id === task.id ? { ...item, completed: checked } : item) })); }} /><span>{task.title}</span></label><button className="dashboard-icon-button" type="button" aria-label={`Supprimer ${task.title}`} onClick={() => setData((current) => ({ ...current, tasks: current.tasks.filter((item) => item.id !== task.id) }))}><Trash2 size={15} /></button></div>)}
        </Panel>
      </div>
      <div className="dashboard-column">
        <Panel title="Mon agenda" meta={calendar.connected ? `${calendar.events.length} événement${calendar.events.length === 1 ? "" : "s"}` : undefined}>
          {calendar.error && <p className="storage-error" role="alert">{calendar.error}</p>}
          {calendar.connected && <button type="button" className="dashboard-secondary mb-2" disabled={calendar.loading} onClick={calendar.refresh}>Actualiser l’agenda</button>}
          {calendar.checking || calendar.loading ? <p className="dashboard-muted" role="status">Chargement de ton agenda…</p> : !calendar.connected ? <><p className="dashboard-muted">Connecte ton compte Google pour retrouver tes événements ici.</p><button type="button" className="dashboard-secondary" onClick={onOpenSettings}>Ouvrir les paramètres</button></> : calendar.events.length ? <div className="dashboard-events">{calendar.events.map((event) => <div className="dashboard-event" key={event.id}><time>{event.allDay ? "Journée" : new Date(event.start).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</time><div><strong>{event.title}</strong><small>{event.allDay ? "Toute la journée" : `${new Date(event.start).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })} – ${new Date(event.end).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`}{event.location ? ` · ${event.location}` : ""}</small></div></div>)}</div> : !calendar.error && <p className="dashboard-muted">{calendar.calendars.length > 0 && calendar.selectedCalendarIds.length === 0 ? "Aucun agenda sélectionné dans les paramètres." : "Aucun événement aujourd’hui."}</p>}
        </Panel>
        <Panel title="Notes" meta={`${data.notes.length} note${data.notes.length === 1 ? "" : "s"}`}>
          <div className="dashboard-notes">{data.notes.map((item) => <ContextMenu.Root key={item.id}>
            <ContextMenu.Trigger asChild><article tabIndex={0} aria-label={`Note du ${new Date(item.createdAt).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })} : ${item.text}`}><small>{new Date(item.createdAt).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}</small><p>{item.text}</p></article></ContextMenu.Trigger>
            <ContextMenu.Portal><ContextMenu.Content className="sidebar-context-menu"><ContextMenu.Item className="sidebar-context-item" onSelect={() => setData((current) => ({ ...current, notes: current.notes.filter((entry) => entry.id !== item.id) }))}>Supprimer la note</ContextMenu.Item></ContextMenu.Content></ContextMenu.Portal>
          </ContextMenu.Root>)}</div>
          {data.notes.length > 0 && <p className="dashboard-muted">Clic droit, appui long ou Maj + F10 sur une note pour la supprimer.</p>}
          <form onSubmit={(event) => { event.preventDefault(); if (!note.trim()) return; setData((current) => ({ ...current, notes: [{ id: newId(), text: note.trim(), createdAt: new Date().toISOString() }, ...current.notes] })); setNote(""); }}><textarea aria-label="Nouvelle note" placeholder="Une note à garder en mémoire…" maxLength={1000} value={note} onChange={(event) => setNote(event.target.value)} /><button className="dashboard-primary" type="submit" disabled={!note.trim()}>Épingler la note</button></form>
        </Panel>
      </div>
    </div>
  </main>;
}
