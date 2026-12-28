import { useState, type Dispatch, type FormEvent, type SetStateAction } from "react";
import { X } from "lucide-react";
import { Dialog } from "radix-ui";
import { addDays } from "../../arcs/services/arcDates";
import type { useGoogleCalendar } from "../useGoogleCalendar";
import { MAX_PRIORITIES, eventsOn, formatDay, formatTime, useRangeEvents } from "../planning";
import { isFrequencyTaskDue, newId, type DashboardData, type Routine } from "../types";

interface Props {
  today: string;
  routines: Routine[];
  data: DashboardData;
  setData: Dispatch<SetStateAction<DashboardData>>;
  calendar: ReturnType<typeof useGoogleCalendar>;
  onClose: () => void;
}

export function PlanTomorrowDialog({ today, routines, data, setData, calendar, onClose }: Props) {
  const tomorrow = addDays(today, 1);
  const pending = data.tasks.filter((task) => !task.completed);
  const [picked, setPicked] = useState<string[]>(() => pending.filter((task) => task.priorityDates?.includes(tomorrow)).map((task) => task.id));
  const [newTask, setNewTask] = useState("");
  const { events, loading, error } = useRangeEvents(calendar, tomorrow, tomorrow, true);
  const tomorrowRoutines = routines.filter((routine) => routine.type !== "frequency" || routine.tasks.some((task) => isFrequencyTaskDue(task, tomorrow, data.routineChecks)));
  const full = picked.length >= MAX_PRIORITIES;

  function toggle(id: string) {
    setPicked((current) => current.includes(id) ? current.filter((item) => item !== id) : current.length < MAX_PRIORITIES ? [...current, id] : current);
  }

  function addTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = newTask.trim();
    if (!title) return;
    const id = newId();
    setData((current) => ({ ...current, tasks: [...current.tasks, { id, title, completed: false }] }));
    toggle(id);
    setNewTask("");
  }

  function validate() {
    setData((current) => ({ ...current, tasks: current.tasks.map((task) => {
      const others = (task.priorityDates ?? []).filter((day) => day !== tomorrow);
      return { ...task, priorityDates: picked.includes(task.id) ? [...others, tomorrow] : others };
    }) }));
    onClose();
  }

  return <Dialog.Root open onOpenChange={(open) => { if (!open) onClose(); }}>
    <Dialog.Portal>
      <Dialog.Overlay className="plan-overlay" />
      <Dialog.Content className="plan-drawer">
        <div className="dashboard-card-heading">
          <div><Dialog.Title>Planifier demain</Dialog.Title><Dialog.Description className="dashboard-muted">{formatDay(tomorrow, { weekday: "long", day: "numeric", month: "long" })}</Dialog.Description></div>
          <Dialog.Close className="dashboard-icon-button" aria-label="Fermer"><X size={20} /></Dialog.Close>
        </div>

        <h3>1. Choisis tes priorités · {picked.length}/{MAX_PRIORITIES}</h3>
        {pending.length === 0 && <p className="dashboard-muted">Aucune tâche en attente.</p>}
        {pending.map((task) => <button type="button" key={task.id} className="plan-choice" aria-pressed={picked.includes(task.id)} disabled={full && !picked.includes(task.id)} onClick={() => toggle(task.id)}><span>{task.title}</span><b>{picked.includes(task.id) ? "Choisie" : "+"}</b></button>)}

        <h3>2. Une autre idée ?</h3>
        <form className="dashboard-inline plan-add" onSubmit={addTask}><input aria-label="Nouvelle tâche pour demain" placeholder="Ajouter une tâche" maxLength={200} value={newTask} onChange={(event) => setNewTask(event.target.value)} /><button type="submit" className="dashboard-secondary" disabled={!newTask.trim()}>Ajouter</button></form>

        <h3>3. Ce qui t’attend</h3>
        <div className="plan-preview">
          {tomorrowRoutines.map((routine) => <span key={routine.id}>{routine.type === "frequency" ? routine.name : `${routine.start} · ${routine.name}`}</span>)}
          {eventsOn(events, tomorrow).map((event) => <span key={event.id}>{event.allDay ? "Journée" : formatTime(event.start)} · {event.title}</span>)}
          {loading && <span role="status">Chargement de ton agenda…</span>}
          {error && <span role="alert">{error}</span>}
          {!loading && !error && !eventsOn(events, tomorrow).length && <span>{calendar.connected ? "Aucun événement demain." : "Agenda non connecté."}</span>}
        </div>

        <button type="button" className="dashboard-primary plan-validate" onClick={validate}>Valider ma journée de demain</button>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
