import { useState, type Dispatch, type FormEvent, type SetStateAction } from "react";
import { GripVertical, Pencil, Plus, Trash2 } from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogTitle,
} from "../../components/ui/alert-dialog";
import { newId, routineTimeblocksOverlap, type Routine, type RoutineTask, type TaskFrequency } from "./types";

interface Props {
  routines: Routine[];
  setRoutines: Dispatch<SetStateAction<Routine[]>>;
}

const weekdays = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];

function frequencyLabel(frequency: TaskFrequency = { kind: "daily" }) {
  if (frequency.kind === "weekly") return `Chaque ${weekdays[frequency.weekday]?.toLowerCase()}`;
  if (frequency.kind === "interval") return `Tous les ${frequency.days} jours après réalisation`;
  return "Tous les jours";
}

function RoutineForm({ routine, routines, onSave, onCancel }: {
  routine?: Routine;
  routines: Routine[];
  onSave: (routine: Routine) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(routine?.name ?? "");
  const [type, setType] = useState<"timeblock" | "frequency">(routine?.type ?? "timeblock");
  const [start, setStart] = useState(routine && routine.type !== "frequency" ? routine.start : "06:00");
  const [end, setEnd] = useState(routine && routine.type !== "frequency" ? routine.end : "10:00");
  const [tasks, setTasks] = useState<RoutineTask[]>(routine?.tasks ?? [{ id: newId(), title: "" }]);
  const [error, setError] = useState("");
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const conflicts = type === "timeblock" && start && end && start !== end
    ? routines.filter((item) => item.id !== routine?.id && item.type !== "frequency" && routineTimeblocksOverlap({ start, end }, item))
    : [];

  function updateTask(id: string, changes: Partial<RoutineTask>) {
    setTasks((current) => current.map((task) => task.id === id ? { ...task, ...changes } : task));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const namedTasks = tasks.filter((task) => task.title.trim()).map((task) => ({ ...task, title: task.title.trim() }));
    if (!name.trim() || (type === "timeblock" && (!start || !end || start === end))) {
      setError("Indique un nom et, pour un timeblock, des horaires différents.");
      return;
    }
    if (type === "frequency" && namedTasks.some((task) => task.frequency?.kind === "interval" && (!Number.isInteger(task.frequency.days) || task.frequency.days < 1))) {
      setError("Indique un nombre entier de jours strictement positif.");
      return;
    }
    const common = { id: routine?.id ?? newId(), name: name.trim(), tasks: namedTasks };
    onSave(type === "timeblock" ? { ...common, type, start, end } : { ...common, type });
  }

  return (
    <form className="dashboard-card routine-form" onSubmit={submit}>
      <h2>{routine ? "Modifier la routine" : "Nouvelle routine"}</h2>
      <label>Nom<input value={name} onChange={(event) => setName(event.target.value)} maxLength={100} required /></label>
      <label>Type de routine
        <select value={type} onChange={(event) => setType(event.target.value === "frequency" ? "frequency" : "timeblock")}>
          <option value="timeblock">Timeblock · tous les jours à une heure précise</option>
          <option value="frequency">Fréquence · sans horaire précis</option>
        </select>
      </label>
      {type === "timeblock" && <>
        <div className="routine-times">
          <label>Début<input type="time" value={start} onChange={(event) => setStart(event.target.value)} required /></label>
          <label>Fin<input type="time" value={end} onChange={(event) => setEnd(event.target.value)} required /></label>
        </div>
        {conflicts.length > 0 && <p className="routine-conflict" role="status">Attention : cette plage chevauche {conflicts.map((item) => `« ${item.name} »`).join(", ")}.</p>}
      </>}
      <fieldset><legend>Tâches à accomplir</legend>
        {tasks.map((task, index) => {
          const frequency = task.frequency ?? { kind: "daily" };
          return <div className="routine-task" key={task.id}
            draggable onDragStart={() => setDraggedTaskId(task.id)}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              if (!draggedTaskId || draggedTaskId === task.id) return;
              setTasks((current) => {
                const next = [...current];
                const from = next.findIndex((item) => item.id === draggedTaskId);
                const to = next.findIndex((item) => item.id === task.id);
                if (from < 0 || to < 0) return current;
                const [moved] = next.splice(from, 1);
                next.splice(to, 0, moved);
                return next;
              });
              setDraggedTaskId(null);
            }}
            onDragEnd={() => setDraggedTaskId(null)}>
            <div className="dashboard-inline routine-task-row">
              <GripVertical className="routine-drag-handle" size={16} aria-hidden="true" />
              <input aria-label={`Tâche ${index + 1}`} value={task.title} maxLength={200} onChange={(event) => updateTask(task.id, { title: event.target.value })} />
              <button type="button" className="dashboard-icon-button" aria-label={`Supprimer la tâche ${index + 1}`} onClick={() => setTasks((current) => current.filter((item) => item.id !== task.id))}><Trash2 size={16} /></button>
            </div>
            {type === "frequency" && <div className="routine-frequency">
              <label>Fréquence de la tâche {index + 1}
                <select value={frequency.kind} onChange={(event) => updateTask(task.id, { frequency: event.target.value === "weekly" ? { kind: "weekly", weekday: 0 } : event.target.value === "interval" ? { kind: "interval", days: 2 } : { kind: "daily" } })}>
                  <option value="daily">Tous les jours</option>
                  <option value="weekly">Chaque semaine</option>
                  <option value="interval">Après un nombre de jours</option>
                </select>
              </label>
              {frequency.kind === "weekly" && <label>Jour
                <select value={frequency.weekday} onChange={(event) => updateTask(task.id, { frequency: { kind: "weekly", weekday: Number(event.target.value) } })}>
                  {weekdays.map((day, value) => <option value={value} key={day}>{day}</option>)}
                </select>
              </label>}
              {frequency.kind === "interval" && <label>Jours après réalisation
                <input type="number" min="1" step="1" required={Boolean(task.title.trim())} value={Number.isFinite(frequency.days) ? frequency.days : ""} onChange={(event) => updateTask(task.id, { frequency: { kind: "interval", days: event.target.valueAsNumber } })} />
              </label>}
            </div>}
          </div>;
        })}
        <button type="button" className="dashboard-secondary" onClick={() => setTasks((current) => [...current, { id: newId(), title: "" }])}><Plus size={15} /> Ajouter une tâche</button>
      </fieldset>
      {error && <p className="storage-error" role="alert">{error}</p>}
      <div className="dashboard-actions"><button className="dashboard-primary" type="submit">Enregistrer</button><button className="dashboard-secondary" type="button" onClick={onCancel}>Annuler</button></div>
    </form>
  );
}

export function RoutinesPage({ routines, setRoutines }: Props) {
  const [editing, setEditing] = useState<Routine | "new" | null>(null);
  const [deleting, setDeleting] = useState<Routine | null>(null);
  return (
    <main className="dashboard-page routines-page">
      <header className="dashboard-heading"><div><h1>Mes routines</h1><p>Des petits gestes qui accompagnent tes journées.</p></div><button className="dashboard-primary" type="button" onClick={() => setEditing("new")}><Plus size={16} /> Nouvelle routine</button></header>
      {editing && <RoutineForm key={editing === "new" ? "new" : editing.id} routine={editing === "new" ? undefined : editing} routines={routines} onCancel={() => setEditing(null)} onSave={(routine) => { setRoutines((current) => editing === "new" ? [...current, routine] : current.map((item) => item.id === routine.id ? routine : item)); setEditing(null); }} />}
      <div className="routine-list">
        {routines.length === 0 && !editing && <p className="dashboard-card">Crée ta première routine pour la retrouver sur ton Dashboard.</p>}
        {routines.map((routine) => <article className="dashboard-card routine-card" key={routine.id}>
          <div className="dashboard-card-heading"><div><h2>{routine.name}</h2><p className="dashboard-eyebrow">{routine.type === "frequency" ? "Fréquence" : `${routine.start} – ${routine.end}`}</p></div><div className="dashboard-actions"><button type="button" className="dashboard-icon-button" aria-label={`Modifier ${routine.name}`} onClick={() => setEditing(routine)}><Pencil size={16} /></button><button type="button" className="dashboard-icon-button" aria-label={`Supprimer ${routine.name}`} onClick={() => setDeleting(routine)}><Trash2 size={16} /></button></div></div>
          <ul>{routine.tasks.map((task) => <li key={task.id}><span>{task.title}{routine.type === "frequency" && <small className="routine-frequency-label">{frequencyLabel(task.frequency)}</small>}</span></li>)}</ul>
        </article>)}
      </div>
      <AlertDialog open={deleting !== null} onOpenChange={(open) => { if (!open) setDeleting(null); }}>
        <AlertDialogContent>
          <AlertDialogTitle>Supprimer cette routine ?</AlertDialogTitle>
          <AlertDialogDescription>« {deleting?.name} » sera supprimée. Cette action est irréversible.</AlertDialogDescription>
          <div className="dashboard-actions alert-dialog-actions">
            <AlertDialogCancel className="dashboard-secondary">Annuler</AlertDialogCancel>
            <AlertDialogAction className="dashboard-primary" onClick={() => {
              if (!deleting) return;
              setRoutines((current) => current.filter((item) => item.id !== deleting.id));
              if (editing !== "new" && editing?.id === deleting.id) setEditing(null);
              setDeleting(null);
            }}>Supprimer</AlertDialogAction>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}
