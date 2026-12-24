import { useState, type Dispatch, type FormEvent, type SetStateAction } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { newId, type Routine, type RoutineTask } from "./types";

interface Props {
  routines: Routine[];
  setRoutines: Dispatch<SetStateAction<Routine[]>>;
}

function RoutineForm({ routine, onSave, onCancel }: {
  routine?: Routine;
  onSave: (routine: Routine) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(routine?.name ?? "");
  const [start, setStart] = useState(routine?.start ?? "06:00");
  const [end, setEnd] = useState(routine?.end ?? "10:00");
  const [tasks, setTasks] = useState<RoutineTask[]>(routine?.tasks ?? [{ id: newId(), title: "" }]);
  const [error, setError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim() || !start || !end || start === end || !tasks.length || tasks.some((task) => !task.title.trim())) {
      setError("Indique un nom, des horaires différents et au moins une tâche non vide.");
      return;
    }
    onSave({ id: routine?.id ?? newId(), name: name.trim(), start, end, tasks: tasks.map((task) => ({ ...task, title: task.title.trim() })) });
  }

  return (
    <form className="dashboard-card routine-form" onSubmit={submit}>
      <h2>{routine ? "Modifier la routine" : "Nouvelle routine"}</h2>
      <label>Nom<input value={name} onChange={(event) => setName(event.target.value)} maxLength={100} required /></label>
      <div className="routine-times">
        <label>Début<input type="time" value={start} onChange={(event) => setStart(event.target.value)} required /></label>
        <label>Fin<input type="time" value={end} onChange={(event) => setEnd(event.target.value)} required /></label>
      </div>
      <fieldset><legend>Tâches à accomplir</legend>
        {tasks.map((task, index) => (
          <div className="dashboard-inline" key={task.id}>
            <input aria-label={`Tâche ${index + 1}`} value={task.title} maxLength={200} onChange={(event) => setTasks((current) => current.map((item) => item.id === task.id ? { ...item, title: event.target.value } : item))} />
            <button type="button" className="dashboard-icon-button" aria-label={`Supprimer la tâche ${index + 1}`} onClick={() => setTasks((current) => current.filter((item) => item.id !== task.id))}><Trash2 size={16} /></button>
          </div>
        ))}
        <button type="button" className="dashboard-secondary" onClick={() => setTasks((current) => [...current, { id: newId(), title: "" }])}><Plus size={15} /> Ajouter une tâche</button>
      </fieldset>
      {error && <p className="storage-error" role="alert">{error}</p>}
      <div className="dashboard-actions"><button className="dashboard-primary" type="submit">Enregistrer</button><button className="dashboard-secondary" type="button" onClick={onCancel}>Annuler</button></div>
    </form>
  );
}

export function RoutinesPage({ routines, setRoutines }: Props) {
  const [editing, setEditing] = useState<Routine | "new" | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  return (
    <main className="dashboard-page routines-page">
      <header className="dashboard-heading"><div><p className="dashboard-eyebrow">À TON RYTHME</p><h1>Mes routines</h1><p>Des petits gestes qui accompagnent tes journées.</p></div><button className="dashboard-primary" type="button" onClick={() => setEditing("new")}><Plus size={16} /> Nouvelle routine</button></header>
      {editing && <RoutineForm key={editing === "new" ? "new" : editing.id} routine={editing === "new" ? undefined : editing} onCancel={() => setEditing(null)} onSave={(routine) => { setRoutines((current) => editing === "new" ? [...current, routine] : current.map((item) => item.id === routine.id ? routine : item)); setEditing(null); }} />}
      <div className="routine-list">
        {routines.length === 0 && !editing && <p className="dashboard-card">Crée ta première routine pour la retrouver sur ton Dashboard.</p>}
        {routines.map((routine) => <article className="dashboard-card routine-card" key={routine.id}>
          <div className="dashboard-card-heading"><div><h2>{routine.name}</h2><p className="dashboard-eyebrow">{routine.start} – {routine.end}</p></div><div className="dashboard-actions"><button type="button" className="dashboard-icon-button" aria-label={`Modifier ${routine.name}`} onClick={() => setEditing(routine)}><Pencil size={16} /></button><button type="button" className="dashboard-icon-button" aria-label={`Supprimer ${routine.name}`} onClick={() => setDeleting(routine.id)}><Trash2 size={16} /></button></div></div>
          <ul>{routine.tasks.map((task) => <li key={task.id}>{task.title}</li>)}</ul>
          {deleting === routine.id && <div><p>Supprimer cette routine ?</p><div className="dashboard-actions"><button className="dashboard-primary" type="button" onClick={() => { setRoutines((current) => current.filter((item) => item.id !== routine.id)); setDeleting(null); if (editing !== "new" && editing?.id === routine.id) setEditing(null); }}>Supprimer</button><button className="dashboard-secondary" type="button" onClick={() => setDeleting(null)}>Annuler</button></div></div>}
        </article>)}
      </div>
    </main>
  );
}
